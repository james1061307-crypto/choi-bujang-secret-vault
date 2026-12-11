const PATTERNS = [
  {
    "name": "jndi_remote_lookup",
    "condition": "Complete JNDI remote lookup expression in request URL or user-agent",
    "confidence": 0.98,
    "basis": "CVE-2021-44228: attacker-controlled JNDI remote lookup in Log4j messages or parameters.",
    "reference": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  },
  {
    "name": "repeated_remote_lookup",
    "condition": "Complete remote lookup expression with repeated requests",
    "confidence": 0.99,
    "basis": "MITRE ATT&CK T1190: repeated crafted requests attempting to exploit a public-facing application.",
    "reference": "https://attack.mitre.org/techniques/T1190/"
  },
  {
    "name": "partial_jndi_lookup",
    "condition": "Incomplete or malformed JNDI lookup expression without confirmed remote lookup",
    "confidence": 0.65,
    "basis": "CVE-2021-44228: incomplete lookup syntax warrants investigation but is not confirmed exploitation.",
    "reference": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  },
  {
    "name": "vulnerability_scanner_hint",
    "condition": "Recognizable vulnerability scanner or probe indicators without complete exploit syntax",
    "confidence": 0.60,
    "basis": "MITRE ATT&CK T1190 context: scanner indicators may precede exploitation but do not prove an attack.",
    "reference": "https://attack.mitre.org/techniques/T1190/"
  },
  {
    "name": "cve_reference_with_context",
    "condition": "CVE or JNDI reference accompanied by additional suspicious request context",
    "confidence": 0.55,
    "basis": "CVE-2021-44228 and T1190: vulnerability-related references require context before escalation.",
    "reference": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  },
  {
    "name": "insufficient_exploit_evidence",
    "condition": "Ordinary request or isolated technical reference without sufficient exploit indicators",
    "confidence": 0.20,
    "basis": "CVE-2021-44228: a vulnerability name alone does not establish malicious remote lookup.",
    "reference": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  }
];


function normalize(value) {
  if (typeof value !== 'string') return '';

  let text = value.slice(0, 65536);

  for (let i = 0; i < 2; i++) {
    try {
      const decoded = decodeURIComponent(text);
      if (decoded === text) break;
      text = decoded;
    } catch {
      break;
    }
  }

  return text.toLowerCase();
}

function result(name) {
  const pattern = PATTERNS.find(
    item => item.name === name
  );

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

  const fields = [
    normalize(data.url),
    normalize(data.useragent)
  ];

  const count = Number(data.count ?? 0);
  const level = Number(rule.level ?? 0);

  const mitre = Array.isArray(rule.mitre)
    ? rule.mitre
    : [];

  const t1190 = mitre.includes('T1190');

  // Clear remote lookup syntax in an individual request field.
  const remoteLookup =
    /\$\{\s*jndi\s*:\s*(?:ldap|ldaps|rmi|dns|iiop)\s*:\s*\/\/[^\s{}]+\}/i;

  if (fields.some(value => remoteLookup.test(value))) {
    return result(
      count >= 2
        ? 'repeated_remote_lookup'
        : 'jndi_remote_lookup'
    );
  }

  // Incomplete lookup syntax is suspicious, not confirmed.
  if (fields.some(value =>
    /\$\{\s*jndi\b/i.test(value)
  )) {
    return result('partial_jndi_lookup');
  }

  // Scanner indicators alone never trigger blocking.
  const useragent = fields[1];

  if (
    /\b(?:nuclei|nessus|nikto|openvas|zgrab|vulnerability[-_ ]scanner|log4shell[-_ ]scanner)\b/i
      .test(useragent)
  ) {
    return result('vulnerability_scanner_hint');
  }

  // References accompanied by Wazuh exploitation context.
  const reference = fields.some(value =>
    /cve[-_ ]2021[-_ ]44228|\bjndi\b|log4j|log4shell/i
      .test(value)
  );

  if (
    t1190 &&
    level >= 5 &&
    (reference || count >= 1)
  ) {
    return result('cve_reference_with_context');
  }

  return result('insufficient_exploit_evidence');
}