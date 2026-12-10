import { appendFile, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from './decide.mjs';

const FIXTURE_PATH = fileURLToPath(new URL('../fixtures/web-injection.json', import.meta.url));
const ALERTS_LOG_PATH = fileURLToPath(new URL('../alerts.log', import.meta.url));
const CANDIDATE_TTL_SECONDS = 900;
const ENFORCEMENT_STATUS = 'unconnected';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateAlert(alert) {
  if (!isRecord(alert) || typeof alert.id !== 'string'
      || !/^wi-[A-Za-z0-9._-]{1,64}$/u.test(alert.id)) {
    throw new TypeError('INVALID_ALERT_ID');
  }
}

function getCandidate(alert, decision, now) {
  if (decision.action !== 'block') return null;

  const sourceAddress = alert.data?.srcip;
  if (typeof sourceAddress !== 'string' || isIP(sourceAddress) === 0) return null;

  return {
    candidateId: `deny-${alert.id}`,
    effect: 'deny',
    sourceAddress,
    expiresAt: new Date(now.getTime() + CANDIDATE_TTL_SECONDS * 1000).toISOString(),
    evidenceAlertId: alert.id,
    enforcementStatus: ENFORCEMENT_STATUS,
  };
}

function getCandidateStatus(alert, decision, candidate) {
  if (candidate) return ENFORCEMENT_STATUS;
  const sourceAddress = alert.data?.srcip;
  if (decision.action === 'block'
      && (typeof sourceAddress !== 'string' || isIP(sourceAddress) === 0)) {
    return 'not_created_invalid_source_address';
  }
  return 'not_created';
}

function createLogEntry(alert, decision, candidate, timestamp) {
  return {
    timestamp,
    evidenceAlertId: alert.id,
    action: decision.action,
    confidence: decision.confidence,
    reason: decision.reason,
    candidateStatus: getCandidateStatus(alert, decision, candidate),
    ...(candidate ? { candidate } : {}),
  };
}

export async function respond(alerts, { now = new Date(), logPath = ALERTS_LOG_PATH } = {}) {
  if (!Array.isArray(alerts)) throw new TypeError('INVALID_ALERTS');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('INVALID_NOW');
  }

  for (const alert of alerts) validateAlert(alert);

  const timestamp = now.toISOString();
  const results = alerts.map((alert) => {
    const decision = decide(alert);
    const candidate = getCandidate(alert, decision, now);
    return {
      alertId: alert.id,
      action: decision.action,
      candidate,
      logEntry: createLogEntry(alert, decision, candidate, timestamp),
    };
  });

  const lines = results.map(result => JSON.stringify(result.logEntry));
  if (lines.length > 0) await appendFile(logPath, `${lines.join('\n')}\n`, 'utf8');

  return {
    enforcementStatus: ENFORCEMENT_STATUS,
    processed: results.length,
    candidates: results.flatMap(result => result.candidate ? [result.candidate] : []),
    decisions: results.map(({ alertId, action, logEntry }) => ({
      alertId,
      action,
      candidateStatus: logEntry.candidateStatus,
    })),
  };
}

async function main() {
  let fixture;
  try {
    fixture = JSON.parse(await readFile(FIXTURE_PATH, 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('INVALID_FIXTURE_JSON');
    throw error;
  }

  if (!isRecord(fixture) || fixture.schema !== 'aleph.xdr.fixture.v1'
      || fixture.moduleKey !== 'web-injection' || !Array.isArray(fixture.alerts)) {
    throw new Error('INVALID_FIXTURE');
  }

  const result = await respond(fixture.alerts);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  try {
    await main();
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'RESPONDER_FAILED';
    console.error(`XDR 대응 실패: ${reason}`);
    process.exitCode = 1;
  }
}
