const PATTERNS = Object.freeze([
  Object.freeze({
    name: 'same_source_repeated_login_failures',
    condition: '짧은 시간 동안 동일 출발 주소에서 로그인 실패가 연속으로 관측됨',
    evidence: 'MITRE ATT&CK T1110은 무차별 대입을 다루며, 같은 출발 주소의 짧은 시간 내 연속 실패는 자격 증명 추측 시도와 부합한다.',
  }),
  Object.freeze({
    name: 'same_password_across_multiple_accounts',
    condition: '동일한 비밀번호가 여러 계정에 대입된 흔적이 관측됨',
    evidence: 'MITRE ATT&CK T1110.003 Password Spraying은 여러 계정에 비밀번호를 시도하는 형태이며, 제시한 신호와 부합한다.',
  }),
]);

const HIGH_WAZUH_LEVEL = 10;
const CONFIDENCE = Object.freeze({
  exactSpray: 0.98,
  clearBurst: 0.92,
  partialFailure: 0.68,
  noMatch: 0.2,
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function getDescription(alert) {
  return typeof alert?.rule?.description === 'string' ? alert.rule.description : '';
}

function getAttemptCount(alert, description) {
  const rawCount = alert?.data?.count;
  const fieldCount = typeof rawCount === 'number'
    ? rawCount
    : typeof rawCount === 'string' && /^\d+$/u.test(rawCount.trim())
      ? Number(rawCount)
      : Number.NaN;
  if (Number.isFinite(fieldCount) && fieldCount > 0) return fieldCount;
  const describedCount = description.match(/(\d+)\s*건/u);
  return describedCount ? Number(describedCount[1]) : 0;
}

function getAccountCount(value) {
  if (Array.isArray(value)) return value.length;
  if (typeof value !== 'string' || !value.trim()) return 0;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.length;
  } catch {
    // Non-JSON account lists are handled as delimited text below.
  }
  return value.split(/[,\s;|]+/u).filter(Boolean).length;
}

function mentionsMultipleAccounts(alert, description) {
  return getAccountCount(alert?.data?.accounts) > 1
    || /여러 계정|서로 다른 계정|계정\s*\d+\s*개/u.test(description);
}

function hasBurstContext(description) {
  return /\d+\s*분/u.test(description)
    || /같은 간격|연속|이어졌|쌓였/u.test(description);
}

function getDecision(confidence, reason) {
  const action = confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record';
  return { action, confidence, reason };
}

export function decide(alert) {
  if (!isRecord(alert)) return getDecision(CONFIDENCE.noMatch, 'no_matching_pattern');

  const description = getDescription(alert);
  const repeatedFailure = description.includes('실패')
    && !description.includes('비밀번호 변경')
    && getAttemptCount(alert, description) > 1;
  const hasSourceAddress = typeof alert.data?.srcip === 'string' && alert.data.srcip.trim() !== '';
  const level = alert.rule?.level;
  const highLevel = typeof level === 'number' && Number.isFinite(level)
    && level >= HIGH_WAZUH_LEVEL;

  const samePasswordAcrossAccounts = description.includes('같은 비밀번호')
    && mentionsMultipleAccounts(alert, description);
  if (samePasswordAcrossAccounts) {
    return getDecision(CONFIDENCE.exactSpray, PATTERNS[1].name);
  }

  const loginFailure = description.includes('로그인') && description.includes('실패');
  const clearRepeatedFailure = repeatedFailure && loginFailure && hasSourceAddress
    && highLevel && hasBurstContext(description);
  if (clearRepeatedFailure) {
    return getDecision(CONFIDENCE.clearBurst, PATTERNS[0].name);
  }

  if (repeatedFailure) {
    return getDecision(CONFIDENCE.partialFailure, PATTERNS[0].name);
  }
  return getDecision(CONFIDENCE.noMatch, 'no_matching_pattern');
}
