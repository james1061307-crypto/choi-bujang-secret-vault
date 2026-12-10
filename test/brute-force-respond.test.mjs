import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { respond } from '../xdr/brute-force/respond.mjs';
import { decide } from '../xdr/brute-force/decide.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixedNow = new Date('2026-12-10T05:00:00.000Z');

async function withTemporaryLog(callback) {
  const directory = await mkdtemp(join(tmpdir(), 'brute-force-respond-'));
  try {
    await callback(join(directory, 'alerts.log'));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('only block decisions create expiring, explicitly unconnected candidates', async () => {
  const alerts = [
    {
      id: 'bf-01',
      rule: { level: 12, description: '같은 주소에서 2분 안에 로그인 실패 48건이 쌓였습니다.' },
      data: { srcip: '203.0.113.10', count: '48' },
    },
    {
      id: 'bf-02',
      rule: { level: 7, description: '5분 동안 로그인 실패 6건이 있고 그 뒤 성공했습니다.' },
      data: { srcip: '198.51.100.20', count: '6' },
    },
    {
      id: 'bf-03',
      rule: { level: 3, description: '로그인이 성공했습니다.' },
      data: { srcip: '192.0.2.30' },
    },
  ];

  await withTemporaryLog(async (logPath) => {
    const result = await respond(alerts, { now: fixedNow, logPath });
    const blockDecision = decide(alerts[0]);

    assert.equal(result.enforcementStatus, 'unconnected');
    assert.equal(result.processed, alerts.length);
    assert.equal(result.candidates.length, 1);
    assert.deepEqual(result.candidates[0], {
      candidateId: 'deny-bf-01',
      effect: 'deny',
      sourceAddress: '203.0.113.10',
      expiresAt: '2026-12-10T05:15:00.000Z',
      evidenceAlertId: 'bf-01',
      enforcementStatus: 'unconnected',
    });
    assert.equal(result.decisions[0].action, blockDecision.action);
    assert.deepEqual(result.decisions.slice(1).map(({ candidateStatus }) => candidateStatus), [
      'not_created',
      'not_created',
    ]);

    const logLines = (await readFile(logPath, 'utf8')).trimEnd().split(/\r?\n/u);
    assert.equal(logLines.length, alerts.length);
    const entries = logLines.map(line => JSON.parse(line));
    assert.equal(entries[0].candidateStatus, 'unconnected');
    assert.equal(entries[0].candidate.evidenceAlertId, 'bf-01');
    assert.equal(entries[1].action, 'alert');
    assert.equal(entries[1].candidate, undefined);
    assert.equal(entries[2].action, 'record');
    assert.equal(entries[2].candidate, undefined);
    assert.equal(entries.some(entry => 'description' in entry || 'account' in entry), false);
  });
});

test('block decisions without a valid IP do not emit source data into candidates or logs', async () => {
  const alert = {
    id: 'bf-04',
    rule: { level: 12, description: '같은 주소가 여러 계정에 같은 비밀번호를 연속으로 넣었습니다.' },
    data: { srcip: 'Bearer sensitive-value', accounts: ['user01', 'user02'] },
  };

  await withTemporaryLog(async (logPath) => {
    const result = await respond([alert], { now: fixedNow, logPath });
    const log = await readFile(logPath, 'utf8');

    assert.equal(result.candidates.length, 0);
    assert.equal(result.decisions[0].action, 'block');
    assert.equal(result.decisions[0].candidateStatus, 'not_created_invalid_source_address');
    assert.equal(log.includes('sensitive-value'), false);
    assert.match(log, /not_created_invalid_source_address/u);
  });
});

test('every fixture alert gets a response log line and only block decisions get candidates', async () => {
  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const expectedCandidates = fixture.alerts.filter(alert => decide(alert).action === 'block');

  await withTemporaryLog(async (logPath) => {
    const result = await respond(fixture.alerts, { now: fixedNow, logPath });
    const lines = (await readFile(logPath, 'utf8')).trimEnd().split(/\r?\n/u);

    assert.equal(lines.length, fixture.alerts.length);
    assert.equal(result.candidates.length, expectedCandidates.length);
    assert.deepEqual(
      result.candidates.map(candidate => candidate.evidenceAlertId),
      expectedCandidates.map(alert => alert.id),
    );
    assert.ok(result.candidates.every(candidate => candidate.expiresAt === '2026-12-10T05:15:00.000Z'));
    assert.ok(result.candidates.every(candidate => candidate.enforcementStatus === 'unconnected'));
  });
});
