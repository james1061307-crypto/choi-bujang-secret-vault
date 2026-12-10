import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { decide } from '../xdr/brute-force/decide.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function createAlert({ level, description, count, accounts } = {}) {
  return {
    rule: { level, description },
    data: {
      srcip: '192.0.2.10',
      srcuser: 'user01',
      ...(count === undefined ? {} : { count: String(count) }),
      ...(accounts === undefined ? {} : { accounts }),
    },
  };
}

test('clear brute-force patterns block and partial failure signals alert', () => {
  const burst = decide(createAlert({
    level: 12,
    description: '같은 주소에서 2분 안에 로그인 실패 48건이 쌓였습니다.',
    count: 48,
  }));
  assert.deepEqual(burst, {
    action: 'block',
    confidence: 0.99,
    reason: 'same_source_repeated_login_failures',
  });

  const spray = decide(createAlert({
    level: 11,
    description: '서로 다른 계정 15개에 같은 비밀번호 실패가 이어졌습니다.',
    accounts: ['user01', 'user02'],
  }));
  assert.deepEqual(spray, {
    action: 'block',
    confidence: 0.99,
    reason: 'same_password_across_multiple_accounts',
  });

  const ambiguous = decide(createAlert({
    level: 7,
    description: '5분 동안 로그인 실패 6건이 있고 그 뒤 성공했습니다.',
    count: 6,
  }));
  assert.equal(ambiguous.action, 'alert');
  assert.ok(ambiguous.confidence >= 0.5 && ambiguous.confidence < 0.85);
  assert.equal(ambiguous.reason, 'same_source_repeated_login_failures');
});

test('normal events are recorded and all fixture alerts receive valid decisions', async () => {
  const normal = decide(createAlert({
    level: 3,
    description: '로그인이 성공했습니다.',
    count: 1,
  }));
  assert.deepEqual(normal, {
    action: 'record',
    confidence: 0.2,
    reason: 'no_matching_pattern',
  });

  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const decisions = fixture.alerts.map(decide);
  assert.equal(decisions.length, fixture.alerts.length);
  assert.ok(decisions.some(decision => decision.action === 'block'));
  assert.ok(decisions.some(decision => decision.action === 'alert'));
  assert.ok(decisions.some(decision => decision.action === 'record'));
  for (const decision of decisions) {
    assert.deepEqual(Object.keys(decision).sort(), ['action', 'confidence', 'reason']);
    assert.ok(['block', 'alert', 'record'].includes(decision.action));
    assert.ok(decision.confidence >= 0 && decision.confidence <= 1);
    assert.equal(decision.action, decision.confidence >= 0.85
      ? 'block'
      : decision.confidence >= 0.5 ? 'alert' : 'record');
  }

  const ordinaryEvents = fixture.alerts.filter((alert) => {
    const description = alert.rule.description;
    return !description.includes('실패') && !description.includes('같은 비밀번호');
  });
  assert.ok(ordinaryEvents.length > 0);
  assert.ok(ordinaryEvents.every(alert => decide(alert).action === 'record'));
  const passwordChangeFailure = fixture.alerts.find(alert =>
    alert.rule.description.includes('비밀번호 변경 화면'));
  assert.equal(decide(passwordChangeFailure).action, 'record');
});

test('password variation attacks block while uncorroborated single failures are recorded', async () => {
  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const passwordVariation = fixture.alerts.find(alert =>
    alert.rule.description.includes('한 글자씩 바꿔'));
  const singleFailureThenSuccess = fixture.alerts.find(alert =>
    alert.rule.description.includes('실패 1건 뒤에 성공'));

  assert.ok(passwordVariation);
  assert.equal(passwordVariation.rule.description.includes('로그인'), false);
  assert.equal(decide(passwordVariation).action, 'block');
  assert.ok(decide(passwordVariation).confidence >= 0.85);

  assert.ok(singleFailureThenSuccess);
  assert.equal(decide(singleFailureThenSuccess).action, 'record');
  assert.ok(decide(singleFailureThenSuccess).confidence < 0.5);

  const unusualSourceFailure = decide(createAlert({
    level: 5,
    description: '평소와 다른 주소에서 로그인 실패가 1건입니다.',
    count: 1,
  }));
  assert.equal(unusualSourceFailure.action, 'alert');
  assert.ok(unusualSourceFailure.confidence >= 0.5
    && unusualSourceFailure.confidence < 0.85);
});

test('decider remains a standalone single-file implementation', async () => {
  const source = await readFile(new URL('../xdr/brute-force/decide.mjs', import.meta.url), 'utf8');
  assert.equal(/^\s*import\s/mu.test(source), false);
  assert.equal(/\b(?:readFile|writeFile|fetch)\s*\(/u.test(source), false);
});
