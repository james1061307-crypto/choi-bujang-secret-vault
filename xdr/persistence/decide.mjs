const PATTERNS = [
  {
    "name": "unsigned_service_change",
    "condition": "New or modified service with confirmed unsigned executable and strong persistence evidence",
    "confidence": 0.98,
    "basis": "MITRE ATT&CK T1543: suspicious system service creation or modification.",
    "reference": "https://attack.mitre.org/techniques/T1543/"
  },
  {
    "name": "suspicious_scheduled_task",
    "condition": "Unfamiliar scheduled task with temporary executable or abnormal scheduling evidence",
    "confidence": 0.96,
    "basis": "MITRE ATT&CK T1053: scheduled task creation for recurring execution.",
    "reference": "https://attack.mitre.org/techniques/T1053/"
  },
  {
    "name": "unknown_autostart_entry",
    "condition": "New autostart entry outside the established baseline with strong persistence evidence",
    "confidence": 0.95,
    "basis": "MITRE ATT&CK T1547.001 and T1543: unexpected startup entries or persistent services.",
    "reference": "https://attack.mitre.org/techniques/T1547/001/"
  },
  {
    "name": "combined_persistence",
    "condition": "Multiple persistence mechanisms reference the same suspicious executable",
    "confidence": 0.99,
    "basis": "MITRE ATT&CK T1543 and T1053: correlated service and scheduled execution indicators.",
    "reference": "https://attack.mitre.org/techniques/T1053/"
  },
  {
    "name": "repeated_unsigned_services",
    "condition": "Repeated registration of unsigned services with corroborating persistence evidence",
    "confidence": 0.97,
    "basis": "MITRE ATT&CK T1543: repeated suspicious service creation events.",
    "reference": "https://attack.mitre.org/techniques/T1543/"
  },
  {
    "name": "uncertain_service_activity",
    "condition": "Service change or restart without sufficient evidence of malicious persistence",
    "confidence": 0.60,
    "basis": "MITRE ATT&CK T1543: service changes require investigation and contextual verification.",
    "reference": "https://attack.mitre.org/techniques/T1543/"
  },
  {
    "name": "uncertain_scheduled_task",
    "condition": "Scheduled task activity with unknown signature or insufficient baseline information",
    "confidence": 0.60,
    "basis": "MITRE ATT&CK T1053: scheduled tasks may be legitimate or abused.",
    "reference": "https://attack.mitre.org/techniques/T1053/"
  },
  {
    "name": "uncertain_file_integrity",
    "condition": "Unexpected executable or startup folder change without confirmed malicious execution",
    "confidence": 0.65,
    "basis": "MITRE ATT&CK T1547.001: unexpected startup folder changes warrant investigation.",
    "reference": "https://attack.mitre.org/techniques/T1547/001/"
  },
  {
    "name": "insufficient_persistence_evidence",
    "condition": "Routine activity or insufficient evidence of malicious persistence",
    "confidence": 0.20,
    "basis": "MITRE ATT&CK T1543 and T1053: legitimate service and task activity alone does not prove compromise.",
    "reference": "https://attack.mitre.org/techniques/T1543/"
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
  const path = normalize(data.path);

  const level = Number(rule.level ?? 0);
  const count = Number(data.count ?? 0);

  const mitre = Array.isArray(rule.mitre)
    ? rule.mitre
    : [];

  const serviceTechnique = mitre.some(
    v => /^T1543(?:\.\d{3})?$/.test(v)
  );

  const taskTechnique = mitre.some(
    v => /^T1053(?:\.\d{3})?$/.test(v)
  );

  const startupTechnique = mitre.some(
    v => /^T1547(?:\.\d{3})?$/.test(v)
  );

  const service = /서비스|service/.test(desc);
  const task = /예약\s*작업|scheduled\s*task/.test(desc);

  const startup =
    /시작\s*(폴더|프로그램|항목)|startup|autostart/.test(desc);

  const unsigned =
    /서명(?:이|은)?\s*(없는|없음|없습니다|되지 않은)|미서명|\bunsigned\b/.test(desc);

  const unknown =
    /처음\s*보는|평소\s*목록에\s*없는|낯선|미등록|unfamiliar|unknown|not in.*baseline/.test(desc);

  const temporary =
    /임시\s*(폴더|파일)|temporary/.test(desc) ||
    /(?:^|[\\/])(?:temp|tmp)(?:[\\/]|$)/.test(path);

  const changed =
    /새\s*서비스|신규\s*서비스|\bnew\s+service\b|등록|추가|생성|바뀌|변경|created|registered|modified|added/.test(desc);

  const abnormalSchedule =
    /수업\s*시간\s*밖|비정상\s*시각|outside.*hours/.test(desc);

  const randomName =
    /임의\s*문자열|무작위|random/.test(desc);

  const persistent =
    /다시\s*켜도|재부팅.*유지|persistent|survive.*reboot/.test(desc);

  const sameExecutable =
    /같은\s*(임시\s*)?파일|same.*file|same.*executable/.test(desc);

  // Explicitly unconfirmed evidence must not trigger blocking.
  const uncertain =
    /확인되지|아직\s*모르|확인\s*불가|실행된\s*기록은\s*없|등록은\s*없/.test(desc);

  const strongContext =
    Number.isFinite(level) &&
    level >= 10 &&
    !uncertain;

  if (strongContext) {

    if (
      taskTechnique &&
      (serviceTechnique || startupTechnique) &&
      task &&
      (service || startup) &&
      temporary &&
      sameExecutable
    ) {
      return result('combined_persistence');
    }

    if (
      serviceTechnique &&
      service &&
      unsigned &&
      changed &&
      count >= 2
    ) {
      return result('repeated_unsigned_services');
    }

    if (
      serviceTechnique &&
      service &&
      unsigned &&
      changed
    ) {
      return result('unsigned_service_change');
    }

    if (
      taskTechnique &&
      task &&
      temporary &&
      (unknown || abnormalSchedule || randomName)
    ) {
      return result('suspicious_scheduled_task');
    }

    if (
      (serviceTechnique || startupTechnique) &&
      unknown &&
      changed &&
      (startup || (service && persistent))
    ) {
      return result('unknown_autostart_entry');
    }
  }

  // Ambiguous evidence is recorded as an alert only.
  if (Number.isFinite(level) && level >= 5) {

    if (
      (serviceTechnique || startupTechnique) &&
      (startup || temporary)
    ) {
      return result('uncertain_file_integrity');
    }

    if (taskTechnique && task) {
      return result('uncertain_scheduled_task');
    }

    if (serviceTechnique && service) {
      return result('uncertain_service_activity');
    }
  }

  return result('insufficient_persistence_evidence');
}
