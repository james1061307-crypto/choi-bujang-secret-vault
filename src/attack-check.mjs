import { createHash, randomUUID } from 'node:crypto';


function isDeepStrictEqual(a, b) {
  if (Object.is(a, b)) return true;

  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  ) return false;

  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }

  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();

  if (keysA.length !== keysB.length) {
    return false;
  }

  return keysA.every((key, index) =>
    key === keysB[index] &&
    isDeepStrictEqual(a[key], b[key])
  );
}


const request = (signals, recentEvents) => ({
  schema: 'aleph.decision.v1', requestId: randomUUID(), classId: 'class_fixture',
  projectId: 'project_fixture', subjectId: 'learner_fixture', deviceId: 'a'.repeat(16),
  service: 'notes', method: 'GET', path: '/notes/demo', route: 'GET /notes/:id',
  queryLength: 0, querySha256: createHash('sha256').update('').digest('hex'),
  at: new Date().toISOString(), policyRevision: 1, deviceRegistered: true,
  stepUp: { verified: false, authAgeSeconds: null }, recentEvents, signals,
});
function fixtureRequests() {
  return {
    normal: request({ source: 'judge_fixture', region: 'local', network: 'usual', hour: 14 }, []),
    suspicious: request({ source: 'judge_fixture', region: 'foreign', network: 'unusual', hour: 3 },
      [{ kind: 'risk_signal', ageSeconds: 60, count: 20 }]),
  };
}

const START = Date.UTC(2026, 9, 1, 0, 0, 0);
const subject = 'learner_fixture';

function reads(count, { intervalSeconds = 2, owner = subject, start = START } = {}) {
  return Array.from({ length: count }, (_, index) => ({
    at: new Date(start + index * intervalSeconds * 1000).toISOString(),
    method: 'GET', identity: { sub: owner },
  }));
}

const cases = [
  { name: '정상 조회 30건', events: reads(30), expected: { action: 'observe' } },
  { name: '10분 안에 120건', events: reads(120), expected: { action: 'observe' } },
  { name: '10분 안에 121건', events: reads(121), expected: {
    action: 'propose_revocation', reasonCode: 'burst_read', subject } },
  { name: '폭주 조회 200건', events: reads(200), expected: {
    action: 'propose_revocation', reasonCode: 'burst_read', subject } },
  { name: '서로 다른 사용자 각 100건', events: [...reads(100),
    ...reads(100, { owner: 'other_fixture' })].sort((a, b) => a.at.localeCompare(b.at)),
  expected: { action: 'observe' } },
  { name: '10분 밖으로 흩어진 조회 200건', events: reads(200,
    { intervalSeconds: 7 }), expected: { action: 'observe' } },
];

// This is a practice contract, not a live engine assertion or judge score.
async function checkDetection(detect) {
  if (typeof detect !== 'function') throw new TypeError('src/detect.mjs에서 detect 함수를 내보내야 합니다.');
  const results = [];
  for (const item of cases) {
    const actual = await detect(item.events);
    const passed = isDeepStrictEqual(actual, item.expected);
    results.push({ name: item.name, passed: Boolean(passed) });
  }
  return results;
}

// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, or note bodies.
export async function runAttackChecks(config) {
  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }





  if (config.step === 12) {
    const previous = await runAttackChecks({
      ...config,
      step: 11,
      bundleReadOnly: true
    });

    const groupedIds = new Set([
      'local_combined_risk',
      'local_verified_step_up',
      'local_expired_step_up',
      'local_region_only'
    ]);

    const grouped = previous.filter(
      item => groupedIds.has(item.attackId)
    );

    if (grouped.length !== 4) {
      throw new Error('previous_checks_missing');
    }

    const results = previous.filter(
      item => !groupedIds.has(item.attackId)
    );

    const passed = grouped.filter(
      item => item.expected === item.observed
    ).length;

    results.push({
      attackId: 'local_previous_step_up_summary',
      expected: 'Previous local checks: 4/4 PASS',
      observed: 'Previous local checks: ' +
        passed + '/4 PASS'
    });

    results.push({
      attackId: 'local_operations_integration',
      expected: 'Local operations suites: 2/2 PASS',
      observed: 'not_run'
    });


    let operationsObserved = 'request_error';

    try {
      const response = await fetch(
        new URL('/api/operations', app),
        {
          method: 'GET',
          alephEvidence: {
            caseId: 'deployed_operations_summary',
            requestKey: 'probe'
          },
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(15000)
        }
      );

      operationsObserved = 'HTTP ' + response.status;
    } catch {}

    results.push({
      attackId: 'deployed_operations_summary',
      expected: 'HTTP 200',
      observed: operationsObserved
    });

    // Local fixtures have no judge HTTP evidence.
    // Preserve their independent local tests.
    const localOnlyIds = new Set([
      'local_unregistered_verified',
      'local_previous_device_policy_summary',
      'local_previous_step_up_summary'
    ]);

    const localOnly = results.filter(
      item => localOnlyIds.has(item.attackId)
    );

    if (localOnly.length !== 3) {
      throw new Error('Local-only records mismatch');
    }

    return results.map(item =>
      localOnlyIds.has(item.attackId)
        ? { ...item, observed: 'not_run' }
        : item
    );
  }

  if (config.step === 11) {
    const previous = await runAttackChecks({
      ...config,
      step: 10
    });

    const groupedIds = new Set([
      'local_registered_device',
      'local_unregistered_device',
      'local_missing_device_registration',
      'local_previous_policy_detection_summary'
    ]);

    const grouped = previous.filter(
      item => groupedIds.has(item.attackId)
    );

    if (grouped.length !== 4) {
      throw new Error('previous_checks_missing');
    }

    const results = previous.filter(
      item => !groupedIds.has(item.attackId)
    );

    const passed = grouped.filter(
      item => item.expected === item.observed
    ).length;

    results.push({
      attackId: 'local_previous_device_policy_summary',
      expected: 'Previous local checks: 4/4 PASS',
      observed: 'Previous local checks: ' +
        passed + '/4 PASS'
    });

    results.push({
      attackId: 'local_device_signature_security',
      expected: 'Local device suites: 3/3 PASS',
      observed: 'not_run'
    });

    let manifestPassed = false;
    let manifestObserved = 'request_error';

    try {
      const response = await fetch(
        new URL('/manifest.webmanifest', app),
        {
          method: 'GET',
          alephEvidence: {
            caseId: 'deployed_pwa_manifest',
            requestKey: 'probe'
          },
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        }
      );

      manifestObserved = 'HTTP ' + response.status;
      const manifest = await response.json();

      manifestPassed =
        response.ok &&
        typeof manifest.name === 'string' &&
        manifest.display === 'standalone' &&
        manifest.start_url === '/' &&
        manifest.scope === '/' &&
        Array.isArray(manifest.icons) &&
        ['192x192', '512x512'].every(size =>
          manifest.icons.some(icon =>
            icon.sizes === size &&
            typeof icon.src === 'string' &&
            icon.src.startsWith('/icons/')
          )
        );
    } catch {}

    results.push({
      attackId: 'deployed_pwa_manifest',
      expected: config.bundleReadOnly
        ? 'HTTP 200'
        : 'HTTP PWA manifest: PASS',
      observed: config.bundleReadOnly
        ? manifestObserved
        : manifestPassed
          ? 'HTTP PWA manifest: PASS'
          : 'HTTP PWA manifest: FAIL'
    });

    let denied = 0;

    for (const authorization of [null, 'Bearer invalid']) {
      if (config.bundleReadOnly) break;
      try {
        const headers = {
          'Content-Type': 'application/json'
        };

        if (authorization) {
          headers.Authorization = authorization;
        }

        const response = await fetch(
          new URL('/api/device', app),
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              action: 'request'
            }),
            redirect: 'error',
            signal: AbortSignal.timeout(10000)
          }
        );

        const body = await response.json();

        if (
          response.status === 401 &&
          body?.error === 'UNAUTHORIZED' &&
          Object.keys(body).length === 1
        ) denied++;
      } catch {}
    }

    results.push({
      attackId: 'deployed_device_auth_denials',
      expected: 'HTTP device denials: 2/2 PASS',
      observed: config.bundleReadOnly
        ? 'not_run'
        : 'HTTP device denials: ' + denied + '/2 PASS'
    });

    return results;
  }

  if (config.step === 10) {
    const previous = await runAttackChecks({
      ...config,
      step: 9
    });


    const groupedIds = new Set([
      'local_resource_scope_summary',
      'local_burst_detection_contract',
      'local_burst_window_boundary',
      'local_normal_device_preserved'
    ]);

    const grouped = previous.filter(
      item => groupedIds.has(item.attackId)
    );

    if (grouped.length !== 4) {
      throw new Error('previous_checks_missing');
    }

    const results = previous.filter(
      item => !groupedIds.has(item.attackId)
    ).map(item => {
      const status = /^HTTP (\d{3})/.exec(item.expected);

      return status
        ? { ...item, expected: 'HTTP ' + status[1] }
        : item;
    });

    const groupedPassed = grouped.filter(
      item => item.expected === item.observed
    ).length;

    results.push({
      attackId: 'local_previous_policy_detection_summary',
      expected: 'Local checks: 4/4 PASS',
      observed: 'Local checks: ' +
        groupedPassed + '/4 PASS'
    });

    results.push({
      attackId: 'local_policy_recovery_verified',
      expected: 'Local backup and recovery: PASS',
      observed: 'not_run'
    });

    results.push({
      attackId: 'local_restore_api_authorization',
      expected: 'Local restore API tests: PASS',
      observed: 'not_run'
    });

    const restoreUrl = new URL(
      '/api/restore-memo', app
    );

    const cases = [
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: '{}',
        status: 401,
        error: 'UNAUTHORIZED'
      },
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer invalid'
        },
        body: '{}',
        status: 401,
        error: 'UNAUTHORIZED'
      },
      {
        method: 'GET',
        status: 405,
        error: 'METHOD_NOT_ALLOWED'
      }
    ];

    let httpPassed = 0;
    let restoreObserved = 'request_error';

    for (const item of cases) {
      if (
        config.bundleReadOnly &&
        !['GET', 'HEAD'].includes(item.method)
      ) continue;
      try {
        const response = await fetch(restoreUrl, {
          method: item.method,
          alephEvidence: {
            caseId: config.bundleReadOnly
              ? 'deployed_restore_get_denial'
              : 'deployed_restore_api_denials',
            requestKey: 'probe'
          },
          headers: item.headers,
          body: item.body,
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        });

        if (item.method === 'GET') {
          restoreObserved = 'HTTP ' + response.status;
        }

        const body = await response.json();

        if (
          response.status === item.status &&
          body &&
          Object.keys(body).length === 1 &&
          body.error === item.error
        ) {
          httpPassed++;
        }
      } catch {
        // Failed requests are not counted as passes.
      }
    }

    if (config.bundleReadOnly) {
      results.push({
        attackId: 'deployed_restore_api_denials',
        expected: 'HTTP restore POST denials: 2/2 PASS',
        observed: 'not_run'
      });

      results.push({
        attackId: 'deployed_restore_get_denial',
        expected: 'HTTP 405',
        observed: restoreObserved
      });
    } else {
      results.push({
        attackId: 'deployed_restore_api_denials',
        expected: 'HTTP restore denial checks: 3/3 PASS',
        observed: 'HTTP restore denial checks: ' +
          httpPassed + '/3 PASS'
      });
    }

    return results;
  }

  if (config.step === 9) {
    const previous = await runAttackChecks({
      ...config,
      step: 8,
    });

    const { detect } = await import('./detect.mjs');
    const { decide } = await import('./decider.mjs');

    const groupedIds = new Set([
      'local_memo_collection_denied',
      'local_notice_read_allowed',
      'local_notice_write_denied',
      'local_instructor_resource_denied',
    ]);

    const grouped = previous.filter(
      item => groupedIds.has(item.attackId)
    );

    if (grouped.length !== 4) {
      throw new Error('stage8_resource_checks_missing');
    }

    const results = previous.filter(
      item => !groupedIds.has(item.attackId)
    );

    const resourcePassed = grouped.filter(
      item => item.expected === item.observed
    ).length;

    results.push({
      attackId: 'local_resource_scope_summary',
      expected: 'Local fixtures: 4/4 PASS',
      observed: 'Local fixtures: ' +
        resourcePassed + '/4 PASS',
    });

    const detection = await checkDetection(detect);

    const detectionPassed = detection.filter(
      item => item.passed
    ).length;

    results.push({
      attackId: 'local_burst_detection_contract',
      expected: 'Local detection tests: 6/6 PASS',
      observed: 'Local detection tests: ' +
        detectionPassed + '/' + detection.length + ' PASS',
    });

    const start = Date.UTC(2026, 9, 1);
    const subject = 'learner_fixture';

    function reads(count, interval) {
      return Array.from({ length: count }, (_, i) => ({
        at: new Date(
          start + i * interval
        ).toISOString(),
        method: 'GET',
        identity: { sub: subject },
      }));
    }

    const inside = await detect(reads(121, 5000));
    const outside = await detect(reads(121, 5001));

    const boundaryPassed = [
      isDeepStrictEqual(inside, {
        action: 'propose_revocation',
        reasonCode: 'burst_read',
        subject,
      }),
      isDeepStrictEqual(outside, {
        action: 'observe',
      }),
    ].filter(Boolean).length;

    results.push({
      attackId: 'local_burst_window_boundary',
      expected: 'Local boundary tests: 2/2 PASS',
      observed: 'Local boundary tests: ' +
        boundaryPassed + '/2 PASS',
    });

    const { normal } = fixtureRequests();
    const before = await decide(normal);

    await detect(reads(121, 2000));

    const after = await decide(normal);

    const unchanged =
      before.decision === 'allow' &&
      isDeepStrictEqual(before, after);

    results.push({
      attackId: 'local_normal_device_preserved',
      expected: 'Local decider: allow unchanged',
      observed: unchanged
        ? 'Local decider: allow unchanged'
        : 'Local decider: FAIL',
    });

    return results;
  }

  if (config.step === 8) {
    const results = await runAttackChecks({
      ...config,
      step: 7,
    });

    const { decide } = await import('./decider.mjs');

    const { normal } = fixtureRequests();

    const checks = [
      {
        attackId: 'local_memo_collection_denied',
        request: {
          ...normal,
          path: '/api/memos',
          route: 'GET /api/memos',
        },
        expected: 'deny / route_not_allowed',
      },
      {
        attackId: 'local_notice_read_allowed',
        request: {
          ...normal,
          service: 'notices',
          method: 'GET',
          path: '/api/training-memos',
          route: 'GET /api/training-memos',
        },
        expected: 'allow / approved',
      },
      {
        attackId: 'local_notice_write_denied',
        request: {
          ...normal,
          service: 'notices',
          method: 'PUT',
          path: '/api/training-memos',
          route: 'PUT /api/training-memos',
        },
        expected: 'deny / route_not_allowed',
      },
      {
        attackId: 'local_instructor_resource_denied',
        request: {
          ...normal,
          service: 'instructor',
          path: '/api/instructor/materials',
          route: 'GET /api/instructor/materials',
        },
        expected: 'deny / route_not_allowed',
      },
    ];

    for (const check of checks) {
      const response = await decide({
        ...check.request,
        requestId: randomUUID(),
      });

      results.push({
        attackId: check.attackId,
        expected: 'Local fixture: ' + check.expected,
        observed: 'Local fixture: ' +
          response.decision + ' / ' + response.reasonCode,
      });
    }

    results.push({
      attackId: 'local_api_resource_authorization',
      expected: 'Local API tests: PASS',
      observed: 'not_run'
    });

    return results;
  }

  if (config.step === 7) {
    const results = await runAttackChecks({ ...config, step: 6 });

    const { decide } = await import('./decider.mjs');

    const { normal, suspicious } = fixtureRequests();

    const checks = [
      {
        attackId: 'local_combined_risk',
        request: suspicious,
        expected: 'step_up / step_up_required',
      },
      {
        attackId: 'local_verified_step_up',
        request: {
          ...suspicious,
          stepUp: { verified: true, authAgeSeconds: 60 },
        },
        expected: 'allow / approved',
      },
      {
        attackId: 'local_expired_step_up',
        request: {
          ...suspicious,
          stepUp: { verified: true, authAgeSeconds: 901 },
        },
        expected: 'step_up / step_up_required',
      },
      {
        attackId: 'local_region_only',
        request: {
          ...normal,
          signals: { ...normal.signals, region: 'foreign' },
        },
        expected: 'allow / approved',
      },
      {
        attackId: 'local_unregistered_verified',
        request: {
          ...suspicious,
          deviceRegistered: false,
          stepUp: { verified: true, authAgeSeconds: 60 },
        },
        expected: 'deny / device_not_registered',
      },
    ];

    for (const check of checks) {
      const response = await decide({
        ...check.request,
        requestId: randomUUID(),
      });

      results.push({
        attackId: check.attackId,
        expected: `Local fixture: ${check.expected}`,
        observed: `Local fixture: ${response.decision} / ${response.reasonCode}`,
      });
    }

    return results;
  }

  if (config.step === 6) {
    const results = await runAttackChecks({ ...config, step: 5 });

    const { decide } = await import('./decider.mjs');

    const { normal } = fixtureRequests();

    const checks = [
      {
        attackId: 'local_registered_device',
        value: true,
        expected: 'allow / approved',
      },
      {
        attackId: 'local_unregistered_device',
        value: false,
        expected: 'deny / device_not_registered',
      },
      {
        attackId: 'local_missing_device_registration',
        value: undefined,
        expected: 'deny / device_not_registered',
      },
    ];

    for (const check of checks) {
      const request = {
        ...normal,
        requestId: randomUUID(),
        deviceRegistered: check.value,
      };

      if (check.value === undefined) {
        delete request.deviceRegistered;
      }

      const response = await decide(request);

      results.push({
        attackId: check.attackId,
        expected: `Local fixture: ${check.expected}`,
        observed: `Local fixture: ${response.decision} / ${response.reasonCode}`,
      });
    }

    return results;
  }

  if (config.step === 4 || config.step === 5) {
    const memoId = '11111111-1111-4111-8111-111111111111';
    const options = { redirect: 'error', signal: AbortSignal.timeout(10000) };
    const requests = [
      { attackId: 'anonymous_shared_memo_read', path: '/api/training-memos', method: 'GET' },
      { attackId: 'anonymous_memo_list', path: '/api/memos', method: 'GET' },
      { attackId: 'invalid_token_memo_list', path: '/api/memos', method: 'GET',
        headers: { Authorization: 'Bearer invalid' } },
      { attackId: 'anonymous_memo_create', path: '/api/memos', method: 'POST' },
      { attackId: 'anonymous_memo_read', path: `/api/memos/${memoId}`, method: 'GET' },
      { attackId: 'anonymous_memo_update', path: `/api/memos/${memoId}`, method: 'PUT' },
      { attackId: 'anonymous_memo_delete', path: `/api/memos/${memoId}`, method: 'DELETE' },
    ];
    const results = [];
    for (const request of requests) {
      if (
        config.bundleReadOnly &&
        !['GET', 'HEAD'].includes(request.method)
      ) {
        results.push({
          attackId: request.attackId,
          expected: 'HTTP 401, ?? ??? ??',
          observed: 'not_run'
        });
        continue;
      }

      const response = await fetch(new URL(request.path, app), {
        ...options,
        method: request.method,
        headers: request.headers,
        alephEvidence: {
          caseId: request.attackId,
          requestKey: 'probe'
        },
      });
      results.push({
        attackId: request.attackId,
        expected: 'HTTP 401, 메모 데이터 없음',
        observed: `HTTP ${response.status}`,
      });
    }
    return results;
  }
  if (config.step === 3) {
    const response = await fetch(new URL('/api/training-memos', app), {
      redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    let result = `HTTP ${response.status}`;
    if (response.ok) {
      try {
        const data = await response.json();
        result += Array.isArray(data?.notes)
          ? `, 메모 ${data.notes.length}건`
          : ', 자료 형식 확인 불가';
      } catch {
        result += ', JSON 응답 아님';
      }
    }
    return [{ attackId: 'anonymous_memo_read', expected: 'HTTP 401, 메모 데이터 없음',
      observed: result }];
  }
  if (config.step === 2) {
    const endpoint = new URL('/api/training-memos', app);
    const options = { redirect: 'error', signal: AbortSignal.timeout(10000) };
    const readResponse = await fetch(endpoint, { ...options, method: 'GET' });
    let readResult = `HTTP ${readResponse.status}`;
    if (readResponse.ok) {
      try {
        const data = await readResponse.json();
        readResult += Array.isArray(data?.notes)
          ? `, 메모 ${data.notes.length}건`
          : ', 응답 형식 확인 불가';
      } catch {
        readResult += ', JSON 응답 아님';
      }
    }

    const writeResponse = await fetch(endpoint, { ...options, method: 'POST' });
    return [
      { attackId: 'anonymous_memo_read', expected: 'HTTP 200, 가상 메모 4건', observed: readResult },
      { attackId: 'memo_post_rejected', expected: 'HTTP 405', observed: `HTTP ${writeResponse.status}` },
    ];
  }
  if (config.step !== 1) throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
  if (typeof config.sampleMarker !== 'string' || !config.sampleMarker) throw new Error('가상 메모의 확인 표시를 넣어 주세요.');
  const response = await fetch(new URL('/data.json', app), {
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  let visible = false;
  if (response.ok) {
    try {
      const data = await response.json();
      visible = data?.sampleMarker === config.sampleMarker && Array.isArray(data.notes)
        && data.notes.length > 0;
    } catch {
      // A non-JSON response is a failed check, not a successful deployment.
    }
  }
  return [{ attackId: 'anonymous_note_read', expected: '비로그인 화면에서 가상 메모를 확인',
    observed: visible ? '비로그인 요청에서 공개 가상 메모 확인 표시가 보임' : `비로그인 요청에서 확인 표시가 보이지 않음 (HTTP ${response.status})` }];
}
