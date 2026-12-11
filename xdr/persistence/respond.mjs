import { appendFile, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from './decide.mjs';

const FIXTURE_PATH = fileURLToPath(
  new URL('../fixtures/persistence.json', import.meta.url)
);

const ALERTS_LOG_PATH = fileURLToPath(
  new URL('../alerts.log', import.meta.url)
);

const CANDIDATE_TTL_SECONDS = 900;
const ENFORCEMENT_STATUS = 'unconnected';

function validIP(value) {
  return typeof value === 'string' && isIP(value) !== 0;
}

export async function respond(
  alerts,
  {
    now = new Date(),
    logPath = ALERTS_LOG_PATH
  } = {}
) {
  if (!Array.isArray(alerts)) {
    throw new TypeError('INVALID_ALERTS');
  }

  if (
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime())
  ) {
    throw new TypeError('INVALID_NOW');
  }

  for (const alert of alerts) {
    if (
      !alert ||
      typeof alert.id !== 'string' ||
      !/^ps-[A-Za-z0-9._-]{1,64}$/.test(alert.id)
    ) {
      throw new TypeError('INVALID_ALERT_ID');
    }
  }

  const evaluated = alerts.map(alert => ({
    alert,
    decision: decide(alert)
  }));

  // Do not propose blocking sources shared with normal events.
  const normalSources = new Set(
    evaluated
      .filter(item => item.decision.action === 'record')
      .map(item => item.alert.data?.srcip)
      .filter(validIP)
  );

  const timestamp = now.toISOString();

  const results = evaluated.map(({ alert, decision }) => {
    const sourceAddress = alert.data?.srcip;

    let candidate = null;
    let candidateStatus = 'not_created';

    if (decision.action === 'block') {
      if (!validIP(sourceAddress)) {
        candidateStatus = 'not_created_invalid_source_address';
      } else if (normalSources.has(sourceAddress)) {
        candidateStatus = 'not_created_shared_normal_source';
      } else {
        candidate = {
          candidateId: 'deny-' + alert.id,
          effect: 'deny',
          sourceAddress,
          expiresAt: new Date(
            now.getTime() + CANDIDATE_TTL_SECONDS * 1000
          ).toISOString(),
          evidenceAlertId: alert.id,
          enforcementStatus: ENFORCEMENT_STATUS
        };

        candidateStatus = ENFORCEMENT_STATUS;
      }
    }

    const logEntry = {
      timestamp,
      evidenceAlertId: alert.id,
      action: decision.action,
      confidence: decision.confidence,
      reason: decision.reason,
      candidateStatus,
      ...(candidate ? { candidate } : {})
    };

    return {
      alertId: alert.id,
      action: decision.action,
      candidateStatus,
      candidate,
      logEntry
    };
  });

  const lines = results.map(
    item => JSON.stringify(item.logEntry)
  );

  if (lines.length > 0) {
    await appendFile(
      logPath,
      lines.join('\n') + '\n',
      'utf8'
    );
  }

  return {
    enforcementStatus: ENFORCEMENT_STATUS,
    processed: results.length,
    candidates: results.flatMap(
      item => item.candidate ? [item.candidate] : []
    ),
    decisions: results.map(item => ({
      alertId: item.alertId,
      action: item.action,
      candidateStatus: item.candidateStatus
    }))
  };
}

async function main() {
  const fixture = JSON.parse(
    await readFile(FIXTURE_PATH, 'utf8')
  );

  if (
    fixture.schema !== 'aleph.xdr.fixture.v1' ||
    fixture.moduleKey !== 'persistence' ||
    !Array.isArray(fixture.alerts)
  ) {
    throw new Error('INVALID_FIXTURE');
  }

  const result = await respond(fixture.alerts);

  process.stdout.write(
    JSON.stringify(result, null, 2) + '\n'
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) ===
    resolve(fileURLToPath(import.meta.url))
) {
  try {
    await main();
  } catch {
    console.error('XDR response failed');
    process.exitCode = 1;
  }
}
