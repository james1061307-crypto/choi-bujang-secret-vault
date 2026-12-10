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

const CONFIDENCE = Object.freeze({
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
  if (Number.isSafeInteger(fieldCount) && fieldCount > 0) return fieldCount;
  const describedCount = description.match(/(\d+)\s*건/u);
  return describedCount ? Number(describedCount[1]) : 0;
}

function countListedAccounts(value) {
  if (Array.isArray(value)) return value.length;
  if (typeof value !== 'string' || !value.trim()) return 0;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.length;
  } catch {
    // Delimited account lists are handled below.
  }
  return value.split(/[,\s;|]+/u).filter(Boolean).length;
}

function getTargetAccountCount(alert, description) {
  const fieldCount = countListedAccounts(alert?.data?.accounts);
  const describedCounts = [...description.matchAll(/계정\s*(\d+)\s*개/gu)]
    .map(([, count]) => Number(count));
  const describedCount = describedCounts.length ? Math.max(...describedCounts) : 0;
  const mentionsMultipleAccounts = /여러 계정|서로 다른 계정|두 계정|계정 이름을 바꿔 가며/u
    .test(description);
  return Math.max(fieldCount, describedCount, mentionsMultipleAccounts ? 2 : 0);
}

function getCountConfidence(count) {
  let confidence = 0;
  if (count >= 2) confidence += 0.04;
  if (count >= 5) confidence += 0.05;
  if (count >= 10) confidence += 0.08;
  if (count >= 30) confidence += 0.12;
  if (count >= 50) confidence += 0.1;
  return confidence;
}

function getTimeConfidence(description) {
  const minutesMatch = description.match(/(\d+)\s*분/u);
  if (minutesMatch) {
    const minutes = Number(minutesMatch[1]);
    if (minutes <= 2) return 0.12;
    if (minutes <= 5) return 0.08;
    if (minutes <= 10) return 0.05;
  }
  if (/같은 간격|연속|이어졌|쌓였/u.test(description)) return 0.05;
  if (/수업 시작 무렵/u.test(description)) return 0.03;
  return 0;
}

function getRuleLevelConfidence(alert) {
  const rawLevel = alert?.rule?.level;
  const level = typeof rawLevel === 'number'
    ? rawLevel
    : typeof rawLevel === 'string' && /^\d+$/u.test(rawLevel.trim())
      ? Number(rawLevel)
      : Number.NaN;
  if (!Number.isFinite(level)) return 0;
  if (level >= 10) return 0.08;
  if (level >= 7) return 0.04;
  return 0;
}

function hasPasswordVariation(description) {
  return /비밀번호.{0,16}(?:한 글자씩|조금씩|하나씩).{0,16}(?:바꿔|변경)/u.test(description);
}

function hasFailureThenSuccess(description) {
  return /실패.{0,32}뒤(?:에)?\s*성공/u.test(description)
    || /fail(?:ed|ure|ures?).{0,32}then.{0,24}success/iu.test(description);
}

function hasReinforcingSignal(alert, description, count, targetAccountCount, samePasswordAcrossAccounts) {
  return count > 1
    || targetAccountCount > 1
    || samePasswordAcrossAccounts
    || hasPasswordVariation(description)
    || hasFailureThenSuccess(description)
    || /계정 이름을 바꿔 가며|잠금 뒤|평소와 다른 주소|같은 간격|연속|이어졌|쌓였/u
      .test(description)
    || (getTimeConfidence(description) >= 0.08 && getRuleLevelConfidence(alert) >= 0.08);
}

function getFailureConfidence(alert, description, count, targetAccountCount, reinforced) {
  const sourceAddress = alert.data?.srcip;
  const account = alert.data?.srcuser;
  const hasSourceAddress = typeof sourceAddress === 'string' && sourceAddress.trim() !== '';
  const hasAccount = (typeof account === 'string' && account.trim() !== '')
    || targetAccountCount > 0;
  let confidence = hasSourceAddress && hasAccount ? 0.4
    : hasSourceAddress || hasAccount ? 0.33 : 0.25;
  if (reinforced) confidence += 0.15;

  confidence += getCountConfidence(count);
  confidence += getTimeConfidence(description);
  confidence += getRuleLevelConfidence(alert);

  if (targetAccountCount > 1) confidence += 0.08;
  if (targetAccountCount >= 10) confidence += 0.05;
  if (/같은 비밀번호|same password/iu.test(description) && targetAccountCount > 1) {
    confidence += 0.25;
  }
  if (hasPasswordVariation(description)) {
    confidence += 0.18;
  }
  if (/계정 이름을 바꿔 가며/u.test(description)) confidence += 0.1;
  if (/잠금 뒤/u.test(description)) confidence += 0.06;
  if (/평소와 다른 주소/u.test(description)) confidence += 0.03;
  if (/간격이 고르지 않/u.test(description)) confidence -= 0.04;

  return Math.max(0, Math.min(0.99, confidence));
}

function getDecision(confidence, reason) {
  const action = confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record';
  return { action, confidence, reason };
}

export function decide(alert) {
  if (!isRecord(alert)) return getDecision(CONFIDENCE.noMatch, 'no_matching_pattern');

  const description = getDescription(alert);
  if (/비밀번호 변경 화면|password change/iu.test(description)) {
    return getDecision(CONFIDENCE.noMatch, 'no_matching_pattern');
  }

  const failureSignal = /실패|fail(?:ed|ure|ures)?/iu.test(description);
  const targetAccountCount = getTargetAccountCount(alert, description);
  const samePasswordAcrossAccounts = /같은 비밀번호|same password/iu.test(description)
    && targetAccountCount > 1;
  if (!failureSignal && !samePasswordAcrossAccounts) {
    return getDecision(CONFIDENCE.noMatch, 'no_matching_pattern');
  }

  const count = getAttemptCount(alert, description);
  const reinforced = hasReinforcingSignal(
    alert,
    description,
    count,
    targetAccountCount,
    samePasswordAcrossAccounts,
  );
  const failureThenSuccess = hasFailureThenSuccess(description);
  const confidence = getFailureConfidence(alert, description, count, targetAccountCount, reinforced);
  const reason = samePasswordAcrossAccounts
    ? PATTERNS[1].name
    : count <= 1 && failureThenSuccess
      ? 'single_failure_followed_by_success'
      : PATTERNS[0].name;
  if (count <= 1 && !reinforced) {
    return getDecision(0.49, 'insufficient_attack_signals');
  }
  return getDecision(confidence, reason);
}
