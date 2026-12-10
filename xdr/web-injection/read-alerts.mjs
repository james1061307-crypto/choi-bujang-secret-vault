import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FIXTURE_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'web-injection.json');
const REDACTED = '[REDACTED]';
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/giu,
  /\b(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|authorization)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/giu,
  /\bBearer\s+[A-Za-z0-9._~+/-]+=*/giu,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/giu,
  /\b(?:sb_secret|sk|gh[pousr]|github_pat|AKIA)[_-]?[A-Za-z0-9_-]{12,}\b/giu,
  /https?:\/\/[^\s:/@]+:[^\s/@]+@/giu,
];

function safeText(value) {
  return SECRET_PATTERNS.reduce((text, pattern) => text.replace(pattern, REDACTED), value);
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseAlerts(fixture) {
  if (!isRecord(fixture) || fixture.schema !== 'aleph.xdr.fixture.v1'
      || fixture.moduleKey !== 'web-injection' || !Array.isArray(fixture.alerts)) {
    throw new Error('INVALID_FIXTURE');
  }

  return fixture.alerts.map((alert) => {
    const time = alert?.timestamp;
    const sourceAddress = alert?.data?.srcip;
    const account = alert?.data?.srcuser ?? '';
    const ruleLevel = alert?.rule?.level;
    const description = alert?.rule?.description;
    if (typeof time !== 'string' || typeof sourceAddress !== 'string'
        || typeof account !== 'string' || typeof ruleLevel !== 'number'
        || !Number.isFinite(ruleLevel) || typeof description !== 'string') {
      throw new Error('INVALID_ALERT');
    }

    return {
      time: safeText(time),
      sourceAddress: safeText(sourceAddress),
      account: safeText(account),
      ruleLevel,
      description: safeText(description),
    };
  });
}

export async function readAlerts() {
  let fixture;
  try {
    fixture = JSON.parse(await readFile(FIXTURE_PATH, 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('INVALID_JSON');
    throw error;
  }
  return parseAlerts(fixture);
}

function formatLines(alerts) {
  const lines = alerts.map((alert) => JSON.stringify({
    time: alert.time,
    sourceAddress: alert.sourceAddress,
    account: alert.account,
    ruleLevel: alert.ruleLevel,
    description: alert.description,
  }));
  return lines.length ? `${lines.join('\n')}\n` : '';
}

const isMain = process.argv[1]
  && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  try {
    process.stdout.write(formatLines(await readAlerts()));
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'READ_FAILED';
    console.error(`경보 읽기 실패: ${reason}`);
    process.exitCode = 1;
  }
}
