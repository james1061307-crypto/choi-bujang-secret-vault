const element = id => document.getElementById(id);

function show(id, value) {
  element(id).textContent = String(value);
}

function addRow(target, values, passed) {
  const tr = document.createElement('tr');

  for (const value of values) {
    const td = document.createElement('td');
    td.textContent = String(value ?? '-');

    if (value === 'PASS') td.className = 'pass';
    if (value === 'FAIL') td.className = 'fail';

    tr.append(td);
  }

  target.append(tr);
}

function reset() {
  for (const id of [
    'rules', 'events', 'revocations',
    'recovery', 'official-count'
  ]) {
    show(id, '미확인');
  }

  for (const id of [
    'rule-names', 'request',
    'recovery-version', 'recovery-time'
  ]) {
    show(id, '');
  }

  show('revocation-state', '실제 엔진 회수 결과 미확인');
  show('official-status', '공식 시험 결과 미확인');

  element('official-progress').value = 0;
  element('decisions').replaceChildren();
  element('detection').replaceChildren();
}

async function refresh() {
  element('refresh').disabled = true;
  reset();

  show('status', '서버 API 결과를 확인하고 있습니다.');

  try {
    const response = await fetch('/api/operations', {
      cache: 'no-store',
      redirect: 'error'
    });

    if (!response.ok) {
      throw new Error('API_FAILED');
    }

    const data = await response.json();

    if (data.schema !== 'byte-back.operations.v1') {
      throw new Error('INVALID_SCHEMA');
    }

    show('rules', data.policy.ruleCount + '개');
    show('rule-names', data.policy.ruleIds.join(' / '));

    show(
      'events',
      data.detection.reduce(
        (sum, item) => sum + item.eventCount, 0
      ) + '건'
    );

    show(
      'revocations',
      '제안 ' + data.revocation.proposals + '건'
    );

    show(
      'revocation-state',
      '가상 사건의 회수 제안이며 실제 회수는 미확인'
    );

    show(
      'recovery',
      data.recovery.backupVerified === true
        ? '검증 ' + data.recovery.verifiedFiles + '개'
        : '미확인'
    );

    show(
      'recovery-version',
      '백업 기준 버전: ' + data.recovery.version
    );

    show(
      'recovery-time',
      '로컬 백업 검증 시각: ' + data.recovery.checkedAt
    );

    const official = data.officialAttacks;

    show(
      'official-count',
      official.passed + ' / ' + official.total
    );

    element('official-progress').value = official.passed;

    show(
      'official-status',
      '통과 ' + official.passed +
      ' / 실패 ' + official.failed +
      ' / 미실행 ' + official.notRun
    );

    for (const item of data.policy.decisions) {
      addRow(element('decisions'), [
        item.name,
        item.expected,
        item.observed,
        item.passed ? 'PASS' : 'FAIL',
        item.requestId,
        item.checkedAt
      ]);
    }

    for (const item of data.detection) {
      addRow(element('detection'), [
        item.eventCount,
        item.expected,
        item.observed,
        item.passed ? 'PASS' : 'FAIL',
        item.requestId,
        item.checkedAt
      ]);
    }

    show('status', '실제 서버 API 응답 수신 완료');

    show(
      'request',
      '요청 ID: ' + data.requestId +
      ' | 확인 시각: ' + data.checkedAt
    );
  } catch {
    reset();
    show('status', 'API 연결 또는 응답 검사 실패 — 결과 미확인');
  } finally {
    element('refresh').disabled = false;
  }
}

element('refresh').addEventListener('click', refresh);
refresh();
