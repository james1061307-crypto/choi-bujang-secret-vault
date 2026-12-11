import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isIP } from 'node:net';

import { decide } from './decide.mjs';

const root = fileURLToPath(
  new URL('../../', import.meta.url)
);

const TTL_MS = 15 * 60 * 1000;

function safeId(value) {
  return typeof value === 'string' &&
    /^pv-[a-zA-Z0-9-]{1,40}$/.test(value)
    ? value
    : null;
}

function safeAccount(value) {
  if (typeof value !== 'string') return null;

  const account = value.trim().toLowerCase();

  return /^[a-z0-9][a-z0-9._-]{0,63}$/.test(account)
    ? account
    : null;
}

function safeAddress(value) {
  if (typeof value !== 'string') return null;

  const address = value.trim();

  if (isIP(address) === 4) return address;

  if (isIP(address) === 6) {
    return new URL(
      'http://[' + address + ']/'
    ).hostname.slice(1, -1);
  }

  return null;
}

function getTarget(alert) {
  const account = safeAccount(alert?.data?.srcuser);
  const sourceAddress = safeAddress(alert?.data?.srcip);

  if (!account || !sourceAddress) return null;

  return { account, sourceAddress };
}

function targetKey(target) {
  return JSON.stringify([
    target.account,
    target.sourceAddress
  ]);
}

export async function respond(
  alerts,
  {
    now = new Date(),
    logPath = resolve(root, 'xdr', 'alerts.log')
  } = {}
) {
  if (!Array.isArray(alerts)) {
    throw new Error('INVALID_ALERTS');
  }

  if (!(now instanceof Date) ||
      !Number.isFinite(now.getTime())) {
    throw new Error('INVALID_TIME');
  }

  const evaluated = alerts.map(alert => ({
    alert,
    decision: decide(alert),
    target: getTarget(alert)
  }));

  const normalTargets = new Set(
    evaluated
      .filter(row =>
        row.decision.action === 'record' &&
        row.target
      )
      .map(row => targetKey(row.target))
  );

  const candidates = [];
  const decisions = [];
  const logs = [];

  const counts = {
    block: 0,
    alert: 0,
    record: 0
  };

  const expiresAt = new Date(
    now.getTime() + TTL_MS
  ).toISOString();

  for (const row of evaluated) {
    const { alert, decision, target } = row;

    const evidenceAlertId = safeId(alert?.id);

    counts[decision.action]++;

    decisions.push({
      evidenceAlertId,
      action: decision.action,
      confidence: decision.confidence,
      reason: decision.reason
    });

    let candidate = null;

    if (
      decision.action === 'block' &&
      evidenceAlertId &&
      target &&
      !normalTargets.has(targetKey(target))
    ) {
      candidate = {
        candidateId: 'revoke-' + evidenceAlertId,
        effect: 'deny',
        requestedAction: 'revoke_session',
        target,
        expiresAt,
        evidenceAlertId,
        enforcementStatus: 'unconnected'
      };

      candidates.push(candidate);
    }

    // Do not persist account names, IP addresses,
    // command contents or raw alerts in response logs.

    logs.push({
      timestamp: now.toISOString(),
      moduleKey: 'privilege',
      evidenceAlertId,
      action: decision.action,
      confidence: decision.confidence,
      reason: decision.reason,
      enforcementStatus: 'unconnected',
      candidate: candidate
        ? {
            candidateId: candidate.candidateId,
            effect: candidate.effect,
            requestedAction: candidate.requestedAction,
            expiresAt: candidate.expiresAt,
            evidenceAlertId
          }
        : null
    });
  }

  if (logs.length > 0) {
    await mkdir(dirname(logPath), {
      recursive: true
    });

    await appendFile(
      logPath,
      logs.map(row => JSON.stringify(row))
        .join('\n') + '\n',
      'utf8'
    );
  }

  return {
    processed: alerts.length,
    counts,
    decisions,
    candidates,
    enforcementStatus: 'unconnected'
  };
}

async function main() {
  const fixture = JSON.parse(
    await readFile(
      resolve(root, 'xdr', 'fixtures', 'privilege.json'),
      'utf8'
    )
  );

  if (
    fixture.schema !== 'aleph.xdr.fixture.v1' ||
    fixture.moduleKey !== 'privilege'
  ) {
    throw new Error('INVALID_FIXTURE');
  }

  const result = await respond(fixture.alerts);

  // Print counts only, not account or source details.

  console.log(JSON.stringify({
    processed: result.processed,
    counts: result.counts,
    candidateCount: result.candidates.length,
    enforcementStatus: result.enforcementStatus
  }));
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) ===
    fileURLToPath(import.meta.url)
) {
  main().catch(() => {
    console.error('Privilege response failed');
    process.exitCode = 1;
  });
}
