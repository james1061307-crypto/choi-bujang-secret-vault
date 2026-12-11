// 9단계에서 학생이 채우는 탐지 함수입니다. 이 기본값은 어떤 접속도 회수하지 않습니다.
// 반 엔진이 검증한 사건만 전달해야 하며, 브라우저가 보낸 사용자 번호는 받지 않습니다.

// Stage 9: read only the documented event fields.
function readEvents(events) {
  if (!Array.isArray(events)) {
    throw new TypeError('invalid_detection_events');
  }

  const normalized = [];

  for (const event of events) {
    const at = event?.at;
    const method = event?.method;
    const subject = event?.identity?.sub;

    if (
      typeof at !== 'string' ||
      typeof method !== 'string' ||
      typeof subject !== 'string' ||
      !method.trim() ||
      !subject.trim()
    ) {
      continue;
    }

    const timestamp = Date.parse(at);

    if (!Number.isFinite(timestamp)) {
      continue;
    }

    normalized.push({
      at: timestamp,
      method,
      subject,
    });
  }

  return normalized;
}


// Stage 9: detect excessive GET requests per subject.
function findBurstRead(events) {
  const WINDOW_MS = 10 * 60 * 1000;
  const READ_LIMIT = 120;

  const subjects = new Map();

  for (const event of events) {
    if (event.method !== 'GET') continue;

    if (!subjects.has(event.subject)) {
      subjects.set(event.subject, []);
    }

    subjects.get(event.subject).push(event.at);
  }

  for (const [subject, timestamps] of subjects) {
    timestamps.sort((a, b) => a - b);

    let left = 0;

    for (let right = 0; right < timestamps.length; right++) {
      while (
        timestamps[right] - timestamps[left] > WINDOW_MS
      ) {
        left++;
      }

      const count = right - left + 1;

      if (count > READ_LIMIT) {
        return subject;
      }
    }
  }

  return null;
}

export function detect(events) {
  const normalized = readEvents(events);
  const subject = findBurstRead(normalized);

  if (subject !== null) {
    return {
      action: 'propose_revocation',
      reasonCode: 'burst_read',
      subject,
    };
  }

  return { action: 'observe' };
}
