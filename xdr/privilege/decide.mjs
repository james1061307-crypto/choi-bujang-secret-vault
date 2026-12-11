const PATTERNS = [
  {
    "name": "suspicious_admin_group_addition",
    "condition": "Administrator group addition with remote or otherwise suspicious account context",
    "confidence": 0.96,
    "basis": "MITRE ATT&CK T1098.007 and T1078: unauthorized privileged group membership and account abuse.",
    "reference": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "escalation_followed_by_command",
    "condition": "Newly acquired administrator privileges followed by privileged command execution",
    "confidence": 0.98,
    "basis": "MITRE ATT&CK T1068 and T1078: suspicious elevated execution and abuse of account privileges.",
    "reference": "https://attack.mitre.org/techniques/T1068/"
  },
  {
    "name": "anomalous_privileged_execution",
    "condition": "Privileged command execution combined with unusual time and unfamiliar source address",
    "confidence": 0.95,
    "basis": "MITRE ATT&CK T1078: anomalous time and source context may indicate valid account abuse.",
    "reference": "https://attack.mitre.org/techniques/T1078/"
  },
  {
    "name": "mass_admin_group_addition",
    "condition": "Multiple accounts added to a privileged group from the same source in a suspicious event",
    "confidence": 0.99,
    "basis": "MITRE ATT&CK T1098.007: suspicious additions of accounts to privileged groups.",
    "reference": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "unexpected_session_elevation",
    "condition": "Session privilege changes to administrator with an unfamiliar source address",
    "confidence": 0.97,
    "basis": "MITRE ATT&CK T1068 and T1078: unexpected elevation and anomalous privileged account activity.",
    "reference": "https://attack.mitre.org/techniques/T1068/"
  },
  {
    "name": "cross_account_privilege_abuse",
    "condition": "Suspicious administrator command execution using another account's privileges",
    "confidence": 0.98,
    "basis": "MITRE ATT&CK T1078: misuse of existing account privileges.",
    "reference": "https://attack.mitre.org/techniques/T1078/"
  },
  {
    "name": "rapid_privilege_reacquisition",
    "condition": "Recently removed administrator privileges are rapidly reacquired",
    "confidence": 0.96,
    "basis": "MITRE ATT&CK T1098.007: repeated suspicious manipulation of privileged group membership.",
    "reference": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "uncertain_privilege_escalation",
    "condition": "Privilege elevation attempt with cancellation or insufficient evidence of successful privileged execution",
    "confidence": 0.65,
    "basis": "MITRE ATT&CK T1068: possible elevation activity requires investigation before enforcement.",
    "reference": "https://attack.mitre.org/techniques/T1068/"
  },
  {
    "name": "uncertain_group_change",
    "condition": "Account or group activity without confirmed unauthorized administrator membership",
    "confidence": 0.60,
    "basis": "MITRE ATT&CK T1098.007: group changes require contextual verification to distinguish legitimate administration.",
    "reference": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "uncertain_admin_command",
    "condition": "Isolated or failed administrator command without corroborating attack evidence",
    "confidence": 0.55,
    "basis": "MITRE ATT&CK T1078: privileged account activity alone does not establish account compromise.",
    "reference": "https://attack.mitre.org/techniques/T1078/"
  },
  {
    "name": "insufficient_privilege_evidence",
    "condition": "Routine account activity or insufficient evidence of privilege escalation",
    "confidence": 0.20,
    "basis": "MITRE ATT&CK T1068 and T1078: ordinary account activity is not proof of malicious elevation.",
    "reference": "https://attack.mitre.org/techniques/T1078/"
  }
];


function normalize(value) {
  return typeof value === 'string'
    ? value.slice(0, 65536).normalize('NFKC').toLowerCase()
    : '';
}

function result(name) {
  const pattern = PATTERNS.find(p => p.name === name);
  const confidence = pattern.confidence;

  return {
    action:
      confidence >= 0.85 ? 'block' :
      confidence >= 0.5 ? 'alert' :
      'record',
    confidence,
    reason: pattern.name
  };
}

export function decide(alert) {
  const data = alert?.data ?? {};
  const rule = alert?.rule ?? {};

  const desc = normalize(rule.description);
  const group = normalize(data.group).trim();

  const level = Number(rule.level ?? 0);
  const count = Number(data.count ?? 0);

  const mitre = Array.isArray(rule.mitre)
    ? rule.mitre
    : [];

  const privilegeTechnique = mitre.some(
    v => /^T(?:1068|1078|1098)(?:\.\d{3})?$/.test(v)
  );

  const adminGroup = group
    ? /^(administrators|administrator|admins|admin|domain admins|관리자|관리자 그룹)$/.test(group)
    : /관리자\s*그룹|administrator\s*group/.test(desc);

  const groupActivity =
    /그룹|group/.test(desc) || group.length > 0;

  const groupAddition =
    /추가|가입|들어가|들어왔|added|joined/.test(desc);

  const command =
    /관리자\s*명령|권한\s*명령|명령\s*(?:이\s*)?실행|privileged\s*command|admin(?:istrator)?\s*command/.test(desc);

  const elevation =
    /권한\s*상승|관리자\s*권한|관리자가\s*된|관리자로\s*들어|privilege\s*escalation|elevat/.test(desc);

  const newAdministrator =
    /방금\s*관리자가\s*된|새로\s*관리자가\s*된|newly.*administrator/.test(desc);

  const unfamiliarSource =
    /처음\s*보는|처음\s*봅니다|낯선|unfamiliar|unusual\s*source/.test(desc);

  const remoteSource =
    /원격\s*주소|remote\s*(?:address|source)/.test(desc);

  const sameSource =
    /같은\s*주소|동일\s*주소|same\s*source/.test(desc);

  const unusualTime =
    /수업\s*시간\s*밖|업무\s*시간\s*밖|업무처럼\s*보이지\s*않는\s*시각|비정상\s*시각|outside.*hours/.test(desc);

  const ordinaryAccount =
    /평범한\s*계정|일반\s*계정|ordinary\s*account/.test(desc);

  const immediate =
    /방금|곧바로|직후|즉시|immediately/.test(desc);

  const sessionElevation =
    /세션/.test(desc) &&
    /관리자\s*권한(?:으로)?\s*(?:바뀌|변경|상승)/.test(desc);

  const otherAccount =
    /다른\s*계정의\s*권한|another\s*account/.test(desc);

  const removed =
    /빠진|제거|회수|removed|revoked/.test(desc);

  const reacquired =
    /다시\s*관리자로\s*들어|권한\s*재획득|reacquir|rejoin/.test(desc);

  const rapid =
    /1분\s*뒤|직후|즉시|짧은\s*시간|within\s*(?:one|1)\s*minute/.test(desc);

  const uncertain =
    /취소|실패|거부|관리자\s*그룹은\s*아닙니다|변경은\s*없|명령은\s*없|설명만|확인되지|cancelled|canceled|failed|denied/.test(desc);

  const approved =
    /(?:^|[\s.])(?:승인된|허가된|정상\s*승인|approved|authorized)\s/.test(desc);

  const strongContext =
    privilegeTechnique &&
    Number.isFinite(level) &&
    level >= 10 &&
    !uncertain &&
    !approved;

  if (strongContext) {

    // Recently removed administrative privileges return.

    if (
      adminGroup &&
      removed &&
      reacquired &&
      (rapid || count >= 2)
    ) {
      return result('rapid_privilege_reacquisition');
    }

    // Multiple accounts receive privileged membership.

    if (
      adminGroup &&
      groupAddition &&
      sameSource &&
      count >= 2
    ) {
      return result('mass_admin_group_addition');
    }

    // Privileged execution under another account.

    if (otherAccount && command) {
      return result('cross_account_privilege_abuse');
    }

    // Unexpected session privilege change.

    if (sessionElevation && unfamiliarSource) {
      return result('unexpected_session_elevation');
    }

    // New administrative rights and command execution.

    if (
      command &&
      (
        newAdministrator ||
        (
          adminGroup &&
          groupAddition &&
          (immediate || ordinaryAccount || unusualTime)
        )
      )
    ) {
      return result('escalation_followed_by_command');
    }

    // Unusual time and unfamiliar source address.

    if (
      command &&
      unusualTime &&
      unfamiliarSource
    ) {
      return result('anomalous_privileged_execution');
    }

    // Suspicious administrative group addition.

    if (
      adminGroup &&
      groupAddition &&
      (remoteSource || unfamiliarSource || ordinaryAccount)
    ) {
      return result('suspicious_admin_group_addition');
    }
  }

  // Unconfirmed events must not create block decisions.

  if (
    privilegeTechnique &&
    Number.isFinite(level) &&
    level >= 5
  ) {

    if (elevation) {
      return result('uncertain_privilege_escalation');
    }

    if (groupActivity || /계정\s*종류/.test(desc)) {
      return result('uncertain_group_change');
    }

    if (command) {
      return result('uncertain_admin_command');
    }
  }

  return result('insufficient_privilege_evidence');
}
