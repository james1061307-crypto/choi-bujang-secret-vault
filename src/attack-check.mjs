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

    const { spawnSync } =
      await import('node:child_process');

    const tests = [
      'test/operations.test.mjs',
      'test/integration-check.test.mjs'
    ];

    let suitesPassed = 0;

    for (const file of tests) {
      const result = spawnSync(
        process.execPath,
        ['--test', file],
        {
          cwd: new URL('../', import.meta.url),
          encoding: 'utf8',
          timeout: 30000,
          windowsHide: true
        }
      );

      if (result.status === 0) suitesPassed++;
    }

    results.push({
      attackId: 'local_operations_integration',
      expected: 'Local operations suites: 2/2 PASS',
      observed: 'Local operations suites: ' +
        suitesPassed + '/2 PASS'
    });

    let apiPassed = false;

    try {
      const response = await fetch(
        new URL('/api/operations', app),
        {
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(15000)
        }
      );

      const report = await response.json();

      apiPassed =
        response.status === 200 &&
        report.schema === 'byte-back.operations.v1' &&
        typeof report.requestId === 'string' &&
        Number.isFinite(Date.parse(report.checkedAt)) &&
        report.policy.ruleCount === 3 &&
        report.policy.decisions.length === 5 &&
        report.policy.decisions.every(
          item => item.passed === true
        ) &&
        report.detection.length === 4 &&
        report.detection.every(
          item => item.passed === true
        ) &&
        report.revocation.actualRevocation === null &&
        report.recovery.backupVerified === true &&
        report.recovery.verifiedFiles === 8 &&
        report.officialAttacks.total === 41 &&
        report.officialAttacks.passed === 0 &&
        report.officialAttacks.failed === 0 &&
        report.officialAttacks.notRun === 41;
    } catch {}

    results.push({
      attackId: 'deployed_operations_summary',
      expected: 'HTTP operations API: PASS',
      observed: apiPassed
        ? 'HTTP operations API: PASS'
        : 'HTTP operations API: FAIL'
    });

    return results;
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

    const { spawnSync } =
      await import('node:child_process');

    const tests = [
      'test/device-security.test.mjs',
      'test/device-ui.test.mjs',
      'test/device-guard.test.mjs'
    ];

    let suitesPassed = 0;

    for (const file of tests) {
      const result = spawnSync(
        process.execPath,
        ['--test', file],
        {
          cwd: new URL('../', import.meta.url),
          encoding: 'utf8',
          timeout: 30000,
          windowsHide: true
        }
      );

      if (result.status === 0) suitesPassed++;
    }

    results.push({
      attackId: 'local_device_signature_security',
      expected: 'Local device suites: 3/3 PASS',
      observed: 'Local device suites: ' +
        suitesPassed + '/3 PASS'
    });

    let manifestPassed = false;

    try {
      const response = await fetch(
        new URL('/manifest.webmanifest', app),
        {
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        }
      );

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
      expected: 'HTTP PWA manifest: PASS',
      observed: manifestPassed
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

    const { spawnSync } =
      await import('node:child_process');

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

    function runLocal(args) {
      return spawnSync(process.execPath, args, {
        cwd: new URL('../', import.meta.url),
        encoding: 'utf8',
        timeout: 30000,
        windowsHide: true
      });
    }

    const verify = runLocal([
      'scripts/policy-recovery.mjs', 'verify'
    ]);

    const diff = runLocal([
      'scripts/policy-recovery.mjs', 'diff'
    ]);

    const selftest = runLocal([
      'scripts/policy-recovery.mjs', 'selftest'
    ]);

    const policyPassed =
      verify.status === 0 &&
      verify.stdout.includes('Backup verification: PASS') &&
      diff.status === 0 &&
      diff.stdout.includes('Changed files: 0') &&
      selftest.status === 0 &&
      selftest.stdout.includes('Backup checks passed: 3/3');

    results.push({
      attackId: 'local_policy_recovery_verified',
      expected: 'Local backup and recovery: PASS',
      observed: policyPassed
        ? 'Local backup and recovery: PASS'
        : 'Local backup and recovery: FAIL'
    });

    const apiTest = runLocal([
      '--test', 'test/restore-api.test.mjs'
    ]);

    results.push({
      attackId: 'local_restore_api_authorization',
      expected: 'Local restore API tests: PASS',
      observed: apiTest.status === 0
        ? 'Local restore API tests: PASS'
        : 'Local restore API tests: FAIL'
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

    for (const item of cases) {
      if (
        config.bundleReadOnly &&
        !['GET', 'HEAD'].includes(item.method)
      ) continue;
      try {
        const response = await fetch(restoreUrl, {
          method: item.method,
          headers: item.headers,
          body: item.body,
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        });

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
        expected: 'HTTP restore GET denial: 1/1 PASS',
        observed: 'HTTP restore GET denial: ' +
          httpPassed + '/1 PASS'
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
    const { fixtureRequests } =
      await import('../scripts/fixture-7.mjs');
    const { checkDetection } =
      await import('../scripts/detect-test.mjs');
    const { isDeepStrictEqual } =
      await import('node:util');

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
    const { fixtureRequests } =
      await import('../scripts/fixture-7.mjs');
    const { randomUUID } = await import('node:crypto');
    const { spawnSync } = await import('node:child_process');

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

    const apiTests = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-name-pattern=stage-eight',
        'test/memos.test.mjs',
      ],
      {
        encoding: 'utf8',
        timeout: 30000,
        windowsHide: true,
      }
    );

    results.push({
      attackId: 'local_api_resource_authorization',
      expected: 'Local API tests: PASS',
      observed: apiTests.status === 0
        ? 'Local API tests: PASS'
        : 'Local API tests: FAIL',
    });

    return results;
  }

  if (config.step === 7) {
    const results = await runAttackChecks({ ...config, step: 6 });

    const { decide } = await import('./decider.mjs');
    const { fixtureRequests } = await import('../scripts/fixture-7.mjs');
    const { randomUUID } = await import('node:crypto');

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
    const { fixtureRequests } = await import('../scripts/fixture-7.mjs');
    const { randomUUID } = await import('node:crypto');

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
