const PATTERNS = Object.freeze([
    {
        "name":  "sql_injection",
        "condition":  "웹 요청 인자에서 SQL 구문 삽입 또는 데이터베이스 조회 구문 조작 신호가 관측됨",
        "evidence":  "MITRE ATT\u0026CK T1190 및 CWE-89: 공개 웹 애플리케이션의 SQL 주입 취약점 악용"
    },
    {
        "name":  "script_injection",
        "condition":  "웹 요청에서 스크립트 태그 또는 스크립트 삽입 표식이 관측됨",
        "evidence":  "MITRE CWE-79: 웹 입력값을 통한 스크립트 주입이며 공개 앱 악용 탐지의 관련 신호"
    },
    {
        "name":  "path_traversal",
        "condition":  "웹 요청 경로에서 상위 디렉터리 접근 또는 반복적인 경로 이탈 표기가 관측됨",
        "evidence":  "MITRE ATT\u0026CK T1190 및 CWE-22: 경로 검증 취약점을 이용한 제한 디렉터리 이탈"
    },
    {
        "name":  "command_injection",
        "condition":  "웹 요청 인자에서 명령 구분자 또는 명령 주입 표식이 반복적으로 관측됨",
        "evidence":  "MITRE ATT\u0026CK T1190 관련 공개 앱 취약점 악용 및 CWE-78 명령 주입"
    },
    {
        "name":  "unconfirmed_web_injection",
        "condition":  "비정상적으로 긴 요청 주소, 이상 검색 또는 단발성 주입 의심 표식이 관측되지만 공격 유형을 확정할 근거가 부족함",
        "evidence":  "MITRE ATT\u0026CK T1190 및 DET0080: 비정상 웹 요청은 초기 의심 신호이며 추가 증거 없이 공격을 확정하지 않음"
    }
].map(pattern => Object.freeze(pattern)));

const CONFIDENCE = Object.freeze({
  normal: 0.20,
  ambiguous: 0.55,
  suspicious: 0.70,
  clear: 0.90,
});

function getDecision(confidence, reason) {
  const score = Math.round(
    Math.max(0, Math.min(1, confidence)) * 100
  ) / 100;

  return {
    action: score >= 0.85
      ? 'block'
      : score >= 0.5
        ? 'alert'
        : 'record',
    confidence: score,
    reason,
  };
}

function decodeRequest(value) {
  let text = typeof value === 'string' ? value : '';

  for (let i = 0; i < 2; i++) {
    try {
      const decoded = decodeURIComponent(text);
      if (decoded === text) break;
      text = decoded;
    } catch {
      break;
    }
  }

  return text;
}

function getCount(alert, description) {
  const raw = alert?.data?.count;

  if (raw !== undefined && raw !== null && raw !== '') {
    const count = Number(raw);
    if (Number.isSafeInteger(count) && count >= 0) {
      return count;
    }
  }

  const match = description.match(/(\d+)\s*(?:번|건)/u);
  return match ? Number(match[1]) : 0;
}

function detectStrongPatterns(description, url) {
  const matches = [];

  const sql =
    /SQL\s*(?:구문|표식)|데이터베이스 조회를 이어 붙/u.test(description)
    || /\bunion\s+(?:all\s+)?select\b|\bselect\b.{0,100}\bfrom\b|\b(?:drop|alter)\s+table\b/iu.test(url)
    || /\b(?:or|and)\s+\d+\s*=\s*\d+/iu.test(url);

  const script =
    /스크립트\s*(?:삽입\s*표기|표식)/u.test(description)
    || /<\s*script\b|javascript\s*:|\bon(?:error|load)\s*=/iu.test(url);

  const traversal =
    /경로를 여러 단계 거슬러|경로 이탈 표기/u.test(description)
    || /(?:\.\.[/\\]){2,}/u.test(url);

  const command =
    /명령\s*(?:구분자|주입)\s*표기/u.test(description)
    || /(?:;|\|\||&&|\|)\s*(?:cat|whoami|id|ls|cmd|powershell)\b/iu.test(url);

  if (sql) matches.push(PATTERNS[0].name);
  if (script) matches.push(PATTERNS[1].name);
  if (traversal) matches.push(PATTERNS[2].name);
  if (command) matches.push(PATTERNS[3].name);

  return matches;
}

function detectWeakPattern(description, url) {
  if (/따옴표|\bselect\b|SQL/iu.test(description)) {
    return PATTERNS[0].name;
  }

  if (/스크립트/u.test(description)) {
    return PATTERNS[1].name;
  }

  if (/경로에\s*up\b/iu.test(description)
      || /\.\.[/\\]/u.test(url)) {
    return PATTERNS[2].name;
  }

  if (/구분 문자|구분자/u.test(description)) {
    return PATTERNS[3].name;
  }

  if (/평소보다 (?:길|깁)|이상한 검색|주입처럼 보이는/u.test(description)) {
    return 'unconfirmed_web_injection';
  }

  return null;
}

export function decide(alert) {
  if (!alert || typeof alert !== 'object' || Array.isArray(alert)) {
    return getDecision(CONFIDENCE.normal, 'no_matching_pattern');
  }

  const description =
    typeof alert.rule?.description === 'string'
      ? alert.rule.description
      : '';

  const url = decodeRequest(alert.data?.url);
  const count = getCount(alert, description);

  const rawLevel = Number(alert.rule?.level ?? 0);
  const level = Number.isFinite(rawLevel) ? rawLevel : 0;

  const source = alert.data?.srcip;
  const hasSource =
    typeof source === 'string' && source.trim() !== '';

  const strongPatterns = detectStrongPatterns(description, url);
  const weakPattern = detectWeakPattern(description, url);

  if (
    strongPatterns.length > 0
    && count >= 5
    && level >= 10
    && hasSource
  ) {
    let confidence = CONFIDENCE.clear;

    if (count >= 10) confidence += 0.03;
    if (count >= 15) confidence += 0.02;
    if (level >= 12) confidence += 0.02;
    if (strongPatterns.length > 1) confidence += 0.02;

    return getDecision(
      Math.min(0.99, confidence),
      strongPatterns[0]
    );
  }

  if (strongPatterns.length > 0) {
    let confidence = CONFIDENCE.suspicious;

    if (count > 1) confidence += 0.05;
    if (level >= 8) confidence += 0.04;

    return getDecision(
      Math.min(0.84, confidence),
      strongPatterns[0]
    );
  }

  if (weakPattern && level >= 5) {
    let confidence = CONFIDENCE.ambiguous;

    if (level >= 7) confidence += 0.05;
    if (level >= 8) confidence += 0.05;
    if (count > 1) confidence += 0.05;

    return getDecision(
      Math.min(0.84, confidence),
      weakPattern
    );
  }

  return getDecision(CONFIDENCE.normal, 'no_matching_pattern');
}