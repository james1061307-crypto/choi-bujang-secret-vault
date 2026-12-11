import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURE_PATH = fileURLToPath(
  new URL('../fixtures/exfiltration.json', import.meta.url)
);

export function redact(value) {
  if (typeof value !== 'string') return null;

  return value
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/-----BEGIN[\s\S]*?PRIVATE KEY-----[\s\S]*/gi, '[REDACTED]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [REDACTED]')
    .replace(/\b(password|passwd|token|secret|api[_-]?key|authorization|cookie)\s*[:=].*/gi, '$1=[REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[REDACTED]')
    .replace(/\b(?:sb_secret_|github_pat_|ghp_)[A-Za-z0-9_-]+/g, '[REDACTED]')
    .replace(/\b[A-Za-z0-9_+\/=-]{32,}\b/g, '[REDACTED]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED]')
    .replace(/https?:\/\/\S+/gi, '[URL_REDACTED]')
    .slice(0, 500);
}

export function extractAlert(alert) {
  const timestamp = alert?.timestamp;
  const source = alert?.data?.srcip;
  const account = alert?.data?.srcuser;
  const rawLevel = alert?.rule?.level;

  const level = Number.isInteger(rawLevel)
    && rawLevel >= 0
    && rawLevel <= 16
      ? rawLevel
      : null;

  return {
    timestamp:
      typeof timestamp === 'string'
      && Number.isFinite(Date.parse(timestamp))
        ? new Date(timestamp).toISOString()
        : null,

    sourceAddress:
      typeof source === 'string' && isIP(source)
        ? source
        : null,

    account: redact(account),
    level,
    description: redact(alert?.rule?.description)
  };
}

export async function readAlerts() {
  const fixture = JSON.parse(
    await readFile(FIXTURE_PATH, 'utf8')
  );

  if (
    fixture.schema !== 'aleph.xdr.fixture.v1' ||
    fixture.moduleKey !== 'exfiltration' ||
    !Array.isArray(fixture.alerts)
  ) {
    throw new Error('INVALID_FIXTURE');
  }

  return fixture.alerts.map(extractAlert);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) ===
    resolve(fileURLToPath(import.meta.url))
) {
  try {
    const alerts = await readAlerts();

    for (const alert of alerts) {
      process.stdout.write(
        JSON.stringify(alert) + '\n'
      );
    }
  } catch {
    console.error('XDR alert extraction failed');
    process.exitCode = 1;
  }
}
