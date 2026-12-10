import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { parseAlerts } from '../xdr/brute-force/read-alerts.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const keys = ['account', 'description', 'ruleLevel', 'sourceAddress', 'time'];

test('one extracted JSON line is written per brute-force alert', async () => {
  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const child = spawn(process.execPath, ['xdr/brute-force/read-alerts.mjs'], {
    cwd: root,
    windowsHide: true,
  });
  const stdout = [];
  const stderr = [];
  child.stdout.on('data', chunk => stdout.push(chunk));
  child.stderr.on('data', chunk => stderr.push(chunk));
  const exitCode = await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });

  const output = Buffer.concat(stdout).toString('utf8');
  assert.equal(exitCode, 0);
  assert.equal(Buffer.concat(stderr).toString('utf8'), '');
  assert.equal(output.endsWith('\n'), true);
  const lines = output.trimEnd().split(/\r?\n/u);
  assert.equal(lines.length, fixture.alerts.length);
  for (const line of lines) {
    assert.deepEqual(Object.keys(JSON.parse(line)).sort(), keys);
  }
});

test('secret-like selected values are redacted before extraction output', () => {
  const token = `Bearer ${'x'.repeat(40)}`;
  const fixture = {
    schema: 'aleph.xdr.fixture.v1',
    moduleKey: 'brute-force',
    alerts: [{
      timestamp: '2026-12-10T00:00:00Z',
      data: { srcip: '192.0.2.10', srcuser: token },
      rule: { level: 8, description: `login failed ${token}; password=${'p'.repeat(24)}` },
    }],
  };
  const [alert] = parseAlerts(fixture);
  const output = JSON.stringify(alert);

  assert.deepEqual(Object.keys(alert).sort(), keys);
  assert.equal(alert.account.includes('x'.repeat(40)), false);
  assert.equal(alert.description.includes('x'.repeat(40)), false);
  assert.equal(alert.description.includes('p'.repeat(24)), false);
  assert.equal(output.includes('Bearer'), false);
});
