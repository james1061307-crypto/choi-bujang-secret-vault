const PATTERNS = [
  {
    "name": "large_transfer_unknown_destination",
    "condition": "Large outbound data transfer to an unfamiliar destination",
    "confidence": 0.97,
    "basis": "MITRE ATT&CK T1048: unusual outbound data volume and unfamiliar destinations may indicate exfiltration.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "after_hours_archive_transfer",
    "condition": "Archive files transferred to an unfamiliar destination outside normal working hours",
    "confidence": 0.98,
    "basis": "MITRE ATT&CK T1048: suspicious archive transfers over alternative communication channels.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "repeated_large_transfer",
    "condition": "Repeated large transfers to the same destination with corroborating suspicious context",
    "confidence": 0.96,
    "basis": "MITRE ATT&CK T1041 and T1048: repeated anomalous outbound transfers may indicate data exfiltration.",
    "reference": "https://attack.mitre.org/techniques/T1041/"
  },
  {
    "name": "unusual_port_transfer",
    "condition": "Substantial repeated data transmission through an unusual port",
    "confidence": 0.95,
    "basis": "MITRE ATT&CK T1048: unexpected communication channels combined with significant outbound data.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "bulk_repository_exfiltration",
    "condition": "Large-scale copying of repository contents to an external destination in a short period",
    "confidence": 0.99,
    "basis": "MITRE ATT&CK T1041 and T1048: unusual bulk outbound transmission of collected information.",
    "reference": "https://attack.mitre.org/techniques/T1041/"
  },
  {
    "name": "command_channel_exfiltration",
    "condition": "Repeated large file transmission over a command channel to an unfamiliar destination",
    "confidence": 0.98,
    "basis": "MITRE ATT&CK T1041: data exfiltration over an existing command and control channel.",
    "reference": "https://attack.mitre.org/techniques/T1041/"
  },
  {
    "name": "multiple_destination_archive_transfer",
    "condition": "Large archive files transferred to multiple unfamiliar destinations",
    "confidence": 0.97,
    "basis": "MITRE ATT&CK T1048: unusual outbound archive transfers to unfamiliar destinations.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "uncertain_external_transfer",
    "condition": "Small or moderate transfer to an unfamiliar destination or an unsuccessful transfer attempt",
    "confidence": 0.60,
    "basis": "MITRE ATT&CK T1048: unfamiliar destinations warrant investigation but do not alone establish exfiltration.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "uncertain_volume_anomaly",
    "condition": "Isolated increase in transfer volume or file access without sufficient corroborating attack evidence",
    "confidence": 0.65,
    "basis": "MITRE ATT&CK T1041 and T1048: anomalous data volume requires contextual investigation.",
    "reference": "https://attack.mitre.org/techniques/T1041/"
  },
  {
    "name": "uncertain_archive_activity",
    "condition": "Archive creation, partial transfer, possible backup or limited command-channel activity without confirmed bulk exfiltration",
    "confidence": 0.55,
    "basis": "MITRE ATT&CK T1041 and T1048: preparation or limited transmission alone does not establish successful exfiltration.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "insufficient_exfiltration_evidence",
    "condition": "Routine application activity, normal synchronization or insufficient evidence of malicious outbound transfer",
    "confidence": 0.20,
    "basis": "MITRE ATT&CK T1041 and T1048: ordinary communication without corroborating signals is not proof of exfiltration.",
    "reference": "https://attack.mitre.org/techniques/T1048/"
  }
];


const LARGE_TRANSFER_BYTES = 50000000;

function normalize(value) {
  return typeof value === 'string'
    ? value.slice(0, 65536).normalize('NFKC').toLowerCase()
    : '';
}

function numeric(value) {
  if (
    typeof value !== 'number' &&
    typeof value !== 'string'
  ) {
    return 0;
  }

  const n = Number(value);

  return Number.isFinite(n) && n >= 0 ? n : 0;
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
  const destination = normalize(data.dstip).trim();

  const bytes = numeric(data.bytes);
  const count = numeric(data.count);
  const files = numeric(data.files);
  const level = numeric(rule.level);

  const mitre = Array.isArray(rule.mitre)
    ? rule.mitre
    : [];

  const exfiltrationTechnique = mitre.some(
    v => /^T(?:1041|1048)(?:\.\d{3})?$/.test(v)
  );

  const largeTransfer =
    bytes >= LARGE_TRANSFER_BYTES;

  const transfer =
    /전송|나갔|반출|올라갔|복사됐|복사되|유출|transfer|upload|outbound|exfiltrat/.test(desc);

  const unfamiliarDestination =
    /처음\s*보는|처음\s*봅니다|낯선|평소와\s*다른\s*주소|다른\s*주소|unfamiliar|unknown\s*destination/.test(desc);

  const sameDestination =
    /같은\s*목적지|동일\s*목적지|same\s*destination/.test(desc);

  const externalDestination =
    /외부\s*주소|외부\s*목적지|바깥\s*주소|external\s*(?:address|destination)/.test(desc);

  const multipleDestinations =
    /목적지\s*(?:두|세|여러|\d+)\s*곳|여러\s*목적지|multiple\s*destinations/.test(desc);

  const archive =
    /압축\s*파일|압축\s*자료|archive|compressed|\bzip\b/.test(desc);

  const afterHours =
    /수업\s*시간\s*밖|업무\s*시간\s*밖|업무\s*시간\s*외|after.hours|outside.*hours/.test(desc);

  const repeated =
    count >= 5 ||
    /반복|연속|repeated|consecutive/.test(desc);

  const unusualPort =
    /평소에\s*쓰지\s*않던\s*포트|평소와\s*다른\s*포트|비정상\s*포트|unusual\s*port/.test(desc);

  const commandChannel =
    /명령\s*통로|명령\s*제어\s*채널|command\s*channel|command.and.control/.test(desc);

  const bulkRepository =
    /자료실\s*전체|전체\s*자료실|entire\s*repository/.test(desc);

  const shortPeriod =
    /짧은\s*시간|10분\s*안|short\s*period/.test(desc);

  const volumeAnomaly =
    /대용량|큰\s*파일|전송량|파일\s*수|자료\s*\d+\s*건|large\s*file|volume/.test(desc);

  const knownDestination =
    /평소\s*목적지|평소\s*주소|수업\s*자료\s*주소|목적지는\s*자료실|known\s*destination/.test(desc);

  const backup =
    /백업|backup/.test(desc);

  const synchronization =
    /동기화|synchroniz/.test(desc);

  const failed =
    /실패|취소|거부|failed|cancelled|canceled|denied/.test(desc);

  const noTransfer =
    /전송은\s*아직\s*없|전송은\s*없|전송하지\s*않|no\s*transfer/.test(desc);

  const partial =
    /일부만|큰\s*파일은\s*아닙니다|partial|small\s*file/.test(desc);

  const uncertainBackup =
    /백업처럼\s*보이는|possible\s*backup/.test(desc);

  const approved =
    /(?:^|[\s.])(?:승인된|허가된|정상적인|approved|authorized)\s/.test(desc);

  // Confirmed routine backup or synchronization.

  if (
    (backup || synchronization) &&
    approved &&
    !failed &&
    !unfamiliarDestination
  ) {
    return result('insufficient_exfiltration_evidence');
  }

  // Strong decisions require multiple supporting signals.

  const strongContext =
    exfiltrationTechnique &&
    level >= 10 &&
    largeTransfer &&
    destination.length > 0 &&
    transfer &&
    !failed &&
    !noTransfer &&
    !partial &&
    !approved &&
    !knownDestination &&
    !uncertainBackup;

  if (strongContext) {

    // Entire repository copied externally.

    if (
      bulkRepository &&
      externalDestination &&
      shortPeriod
    ) {
      return result('bulk_repository_exfiltration');
    }

    // Archive transferred to multiple new destinations.

    if (
      archive &&
      unfamiliarDestination &&
      multipleDestinations
    ) {
      return result(
        'multiple_destination_archive_transfer'
      );
    }

    // Large archive transfer outside working hours.

    if (
      archive &&
      afterHours &&
      unfamiliarDestination
    ) {
      return result('after_hours_archive_transfer');
    }

    // Repeated command-channel exfiltration.

    if (
      commandChannel &&
      unfamiliarDestination &&
      repeated
    ) {
      return result('command_channel_exfiltration');
    }

    // Significant transmission through an unusual port.

    if (unusualPort && repeated) {
      return result('unusual_port_transfer');
    }

    // Repeated large transfers to the same destination.

    if (
      sameDestination &&
      repeated &&
      (
        volumeAnomaly ||
        afterHours ||
        count >= 5
      )
    ) {
      return result('repeated_large_transfer');
    }

    // Large outbound transmission to a new destination.

    if (unfamiliarDestination) {
      return result(
        'large_transfer_unknown_destination'
      );
    }
  }

  // Incomplete evidence is an alert, not a block.

  if (
    exfiltrationTechnique &&
    level >= 5
  ) {

    if (
      archive ||
      backup ||
      commandChannel ||
      noTransfer
    ) {
      return result('uncertain_archive_activity');
    }

    if (
      unfamiliarDestination ||
      failed ||
      unusualPort
    ) {
      return result('uncertain_external_transfer');
    }

    if (
      volumeAnomaly ||
      repeated ||
      files >= 2
    ) {
      return result('uncertain_volume_anomaly');
    }

    if (transfer) {
      return result('uncertain_external_transfer');
    }
  }

  return result('insufficient_exfiltration_evidence');
}
