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

test('X01_CLEAR_NOT_BLOCKED: clear brute-force signals block and partial signals alert', async () => {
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

  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const clearAttacks = fixture.alerts.filter((alert) => {
    const description = alert.rule.description;
    const count = Number(alert.data.count);
    return count >= 30
      || /같은 비밀번호|계정 이름을 바꿔 가며|계정 20개/u.test(description);
  });
  assert.ok(clearAttacks.length > 0);
  assert.ok(clearAttacks.every(alert => decide(alert).action === 'block'));
});

test('X01_RECORD_MISMATCH: normal events and an unreinforced single failure are recorded', async () => {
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
  const singleFailure = decide(createAlert({
    level: 3,
    description: '로그인 실패가 1건입니다.',
    count: 1,
  }));
  assert.equal(singleFailure.action, 'record');
  assert.ok(singleFailure.confidence < 0.5);

  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const patternDocument = JSON.parse(await readFile(join(root, 'xdr', 'brute-force', 'patterns.json'), 'utf8'));
  const patternNames = new Set(patternDocument.patterns.map(pattern => pattern.name));
  const decisions = fixture.alerts.map(decide);
  assert.equal(decisions.length, fixture.alerts.length);
  assert.ok(decisions.some(decision => decision.action === 'block'));
  assert.ok(decisions.some(decision => decision.action === 'alert'));
  assert.ok(decisions.some(decision => decision.action === 'record'));
  for (const decision of decisions) {
    assert.deepEqual(Object.keys(decision).sort(), ['action', 'confidence', 'reason']);
    assert.ok(['block', 'alert', 'record'].includes(decision.action));
    assert.ok(decision.confidence >= 0 && decision.confidence <= 1);
    assert.equal(typeof decision.reason, 'string');
    assert.equal(/[\r\n]/u.test(decision.reason), false);
    if (decision.confidence >= 0.5) assert.ok(patternNames.has(decision.reason));
    if (decision.confidence >= 0.5) assert.ok(patternNames.has(decision.reason));
    assert.equal(decision.action, decision.confidence >= 0.85
      ? 'block'
      : decision.confidence >= 0.5 ? 'alert' : 'record');
  }
  assert.equal(decisions.length, 28);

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

test('X01_AMBIGUOUS_NOT_ALERT: reinforced failures alert but one failure followed by success records', async () => {
  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const passwordVariation = fixture.alerts.find(alert =>
    alert.rule.description.includes('한 글자씩 바꿔'));
  const singleFailureThenSuccess = fixture.alerts.filter(alert =>
    /실패\s*1건.{0,12}뒤(?:에)?\s*성공/u.test(alert.rule.description));

  assert.ok(passwordVariation);
  assert.equal(passwordVariation.rule.description.includes('로그인'), false);
  assert.equal(decide(passwordVariation).action, 'block');
  assert.ok(decide(passwordVariation).confidence >= 0.85);

  assert.ok(singleFailureThenSuccess.length > 0);
  assert.ok(singleFailureThenSuccess.every((alert) => {
    const decision = decide(alert);
    return decision.action === 'record' && decision.confidence < 0.5;
  }));

  const unusualSourceFailure = decide(createAlert({
    level: 5,
    description: '평소와 다른 주소에서 로그인 실패가 1건입니다.',
    count: 1,
  }));
  assert.equal(unusualSourceFailure.action, 'alert');
  assert.ok(unusualSourceFailure.confidence >= 0.5
    && unusualSourceFailure.confidence < 0.85);

  const ambiguousFixtureEvents = fixture.alerts.filter((alert) => {
    const description = alert.rule.description;
    const count = Number(alert.data?.count ?? 0);
    return count > 1
      && /실패.*(?:뒤에|그 뒤).*성공|평소와 다른 주소|10분 동안|두 계정|간격은 고르지|잠금 뒤/u
        .test(description);
  });
  assert.ok(ambiguousFixtureEvents.length > 0);
  assert.ok(ambiguousFixtureEvents.every((alert) => {
    const decision = decide(alert);
    return decision.action === 'alert'
      && decision.confidence >= 0.5
      && decision.confidence < 0.85;
  }));
});

test('direct raw-alert decisions match the generated runner result without order dependence', async () => {
  const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', 'brute-force.json'), 'utf8'));
  const result = JSON.parse(await readFile(join(root, 'xdr', 'brute-force', 'result.json'), 'utf8'));
  const directDecisions = fixture.alerts.map(alert => ({
    alertId: alert.id,
    ...decide(alert),
  }));
  const reversedDecisions = [...fixture.alerts].reverse().map(alert => ({
    alertId: alert.id,
    ...decide(alert),
  })).reverse();

  assert.equal(result.schema, 'aleph.xdr.result.v1');
  assert.equal(result.moduleKey, 'brute-force');
  assert.equal(directDecisions.length, 28);
  assert.deepEqual(reversedDecisions, directDecisions);
  assert.deepEqual(result.decisions, directDecisions);
});

test('decider remains a standalone single-file implementation', async () => {
  const source = await readFile(new URL('../xdr/brute-force/decide.mjs', import.meta.url), 'utf8');
  const patternDocument = JSON.parse(await readFile(
    new URL('../xdr/brute-force/patterns.json', import.meta.url),
    'utf8',
  ));
  const patternsDeclaration = source.slice(0, source.indexOf('function isRecord'));

  assert.ok(patternsDeclaration.startsWith('const PATTERNS = Object.freeze(['));
  for (const pattern of patternDocument.patterns) {
    assert.ok(patternsDeclaration.includes(pattern.name));
    assert.ok(patternsDeclaration.includes(pattern.condition));
    assert.ok(patternsDeclaration.includes(pattern.evidence));
  }
  assert.equal(/\bimport\b/u.test(source), false);
  assert.equal(/\b(?:readFile|writeFile|appendFile|fetch|XMLHttpRequest|WebSocket)\b/u.test(source), false);
  assert.equal(/\b(?:process|globalThis)\b/u.test(source), false);
  assert.equal(/\b(?:let|var)\b/u.test(patternsDeclaration), false);
});
