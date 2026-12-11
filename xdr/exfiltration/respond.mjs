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
    /^ex-[a-zA-Z0-9-]{1,40}$/.test(value)
    ? value
    : null;
}

function safeAddress(value) {
  if (typeof value !== 'string') return null;

  const address = value.trim();

  if (isIP(address) === 4) {
    return address;
  }

  if (isIP(address) === 6 && !address.includes('%')) {
    const canonical = new URL(
      'http://[' + address + ']/'
    ).hostname.slice(1, -1);

    const mapped = canonical.match(
      /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/
    );

    if (mapped) {
      const a = parseInt(mapped[1], 16);
      const b = parseInt(mapped[2], 16);

      return [
        a >> 8,
        a & 255,
        b >> 8,
        b & 255
      ].join('.');
    }

    return canonical;
  }

  return null;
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
    destinationAddress: safeAddress(
      alert?.data?.dstip
    )
  }));

  const normalDestinations = new Set(
    evaluated
      .filter(row =>
        row.decision.action === 'record' &&
        row.destinationAddress
      )
      .map(row => row.destinationAddress)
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

    const {
      alert,
      decision,
      destinationAddress
    } = row;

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
      destinationAddress &&
      !normalDestinations.has(destinationAddress)
    ) {
      candidate = {
        candidateId: 'deny-' + evidenceAlertId,
        effect: 'deny',
        requestedAction: 'block_destination',
        destinationAddress,
        expiresAt,
        evidenceAlertId,
        enforcementStatus: 'unconnected'
      };

      candidates.push(candidate);
    }

    logs.push({
      timestamp: now.toISOString(),
      moduleKey: 'exfiltration',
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
      resolve(
        root,
        'xdr',
        'fixtures',
        'exfiltration.json'
      ),
      'utf8'
    )
  );

  if (
    fixture.schema !== 'aleph.xdr.fixture.v1' ||
    fixture.moduleKey !== 'exfiltration'
  ) {
    throw new Error('INVALID_FIXTURE');
  }

  const result = await respond(fixture.alerts);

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
    console.error('Exfiltration response failed');
    process.exitCode = 1;
  });
}
