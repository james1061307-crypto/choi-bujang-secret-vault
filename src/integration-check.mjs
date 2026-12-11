import { createDeviceSession } from './device-ui.mjs';

export async function measureRequest({
  stage,
  name,
  expected,
  send,
  validate = () => true
}) {
  const requestId = crypto.randomUUID();

  const row = {
    stage,
    name,
    source: 'live_http',
    expected: 'HTTP ' + expected,
    observed: 'NOT_RUN',
    result: 'NOT_RUN',
    requestId,
    serverRequestId: null,
    checkedAt: null
  };

  try {
    const response = await send(requestId);

    const serverId =
      response.headers.get('x-vercel-id');

    row.serverRequestId =
      typeof serverId === 'string' &&
      /^[A-Za-z0-9:_-]{1,160}$/.test(serverId)
        ? serverId
        : null;

    let valid = false;

    try {
      valid = await validate(response);
    } catch {}

    row.observed =
      'HTTP ' + response.status +
      (valid ? '' : ' / response mismatch');

    row.result =
      response.status === expected && valid
        ? 'PASS'
        : 'FAIL';
  } catch {
    row.observed = 'REQUEST_ERROR';
    row.result = 'ERROR';
  }

  row.checkedAt = new Date().toISOString();

  return row;
}

export async function runIntegrationChecks({
  session,
  device,
  fetcher = fetch,
  stillCurrent = () => true
}) {
  if (!session?.access_token || !device) {
    throw new Error('APPROVED_DEVICE_REQUIRED');
  }

  const rows = [];

  const authorization =
    'Bearer ' + session.access_token;

  const testId = crypto.randomUUID();
  const testPath = '/api/memos/' + testId;

  const backupId =
    '8ec6ca59-94b9-4c8a-a308-266accfe879d';

  const errorOnly = code => async response => {
    const body = await response.json();

    return body?.error === code &&
      Object.keys(body).length === 1;
  };

  function notRun(stage, name, expected) {
    rows.push({
      stage,
      name,
      source: 'not_executed',
      expected,
      observed: 'NOT_RUN',
      result: 'NOT_RUN',
      requestId: null,
      serverRequestId: null,
      checkedAt: null
    });
  }

  async function check(
    stage,
    name,
    path,
    expected,
    {
      mode = 'anonymous',
      method = 'GET',
      body,
      validate,
      signer = device,
      transform
    } = {}
  ) {
    if (!stillCurrent()) {
      notRun(stage, name, 'HTTP ' + expected);
      return null;
    }

    let parsed;

    const row = await measureRequest({
      stage,
      name,
      expected,

      async send(requestId) {
        const headers = new Headers({
          'X-Request-Id': requestId
        });

        if (mode === 'invalid') {
          headers.set('Authorization', 'Bearer invalid');
        }

        if (['signed', 'unsigned'].includes(mode)) {
          headers.set('Authorization', authorization);
        }

        const options = {
          method,
          headers,
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(15000)
        };

        if (body !== undefined) {
          headers.set('Content-Type', 'application/json');
          options.body = JSON.stringify(body);
        }

        const transport = transform
          ? (url, opts) => transform(url, opts, fetcher)
          : fetcher;

        const response = mode === 'signed'
          ? await signer.signedFetch(
              path, options, transport
            )
          : await transport(path, options);

        if (response.ok) {
          try {
            parsed = await response.clone().json();
          } catch {}
        }

        return response;
      },

      validate
    });

    rows.push(row);

    return {
      passed: row.result === 'PASS',
      data: parsed
    };
  }

  // Stages 1-4: public shell and authentication.
  await check(1, 'public_app', '/', 200);

  await check(2, 'removed_public_data', '/data.json', 404);

  await check(
    3, 'anonymous_shared_read',
    '/api/training-memos', 401,
    { validate: errorOnly('UNAUTHORIZED') }
  );

  await check(
    4, 'invalid_token_read',
    '/api/memos', 401,
    {
      mode: 'invalid',
      validate: errorOnly('UNAUTHORIZED')
    }
  );

  // Stages 5-6: valid signed access and ownership.
  await check(
    6, 'approved_device_read',
    '/api/training-memos', 200,
    {
      mode: 'signed',
      validate: async response =>
        Array.isArray((await response.json()).notes)
    }
  );

  const own = await check(
    5, 'own_memo_list',
    '/api/memos', 200,
    {
      mode: 'signed',
      validate: async response =>
        Array.isArray(await response.json())
    }
  );

  if (own?.passed) {
    const ownsBackup = own.data.some(
      item => item.id === backupId
    );

    if (!ownsBackup) {
      await check(
        5, 'other_test_memo_read',
        '/api/memos/' + backupId, 404,
        {
          mode: 'signed',
          validate: errorOnly('NOT_FOUND')
        }
      );
    } else {
      notRun(5, 'other_test_memo_read', 'HTTP 404');
    }
  } else {
    notRun(5, 'other_test_memo_read', 'HTTP 404');
  }

  // Stage 6: newly generated, unregistered device.
  const unknownDevice = await createDeviceSession();

  await check(
    6, 'unregistered_device',
    '/api/training-memos', 403,
    {
      mode: 'signed',
      signer: unknownDevice,
      validate: errorOnly('DEVICE_DENIED')
    }
  );

  // Stage 8: altered route and forbidden method.
  await check(
    8, 'notice_write_denied',
    '/api/training-memos', 405,
    {
      mode: 'signed',
      method: 'POST',
      body: {},
      validate: errorOnly('METHOD_NOT_ALLOWED')
    }
  );

  // Stage 10: recovery endpoint restrictions.
  await check(
    10, 'anonymous_restore',
    '/api/restore-memo', 401,
    {
      method: 'POST',
      body: {},
      validate: errorOnly('UNAUTHORIZED')
    }
  );

  // Stage 11: no signature.
  await check(
    11, 'unsigned_read',
    '/api/training-memos', 403,
    {
      mode: 'unsigned',
      validate: errorOnly('DEVICE_DENIED')
    }
  );

  // Stage 11: modify path after signing.
  await check(
    11, 'changed_signed_path',
    '/api/training-memos', 403,
    {
      mode: 'signed',
      transform: (_url, options, send) =>
        send('/api/memos', options),
      validate: errorOnly('DEVICE_DENIED')
    }
  );

  // Stage 11: replay the same signed read.
  let replay;

  const first = await check(
    11, 'signed_read_before_replay',
    '/api/training-memos', 200,
    {
      mode: 'signed',
      transform: (url, options, send) => {
        replay = { url, options };
        return send(url, options);
      },
      validate: async response =>
        Array.isArray((await response.json()).notes)
    }
  );

  if (first?.passed && replay && stillCurrent()) {
    rows.push(await measureRequest({
      stage: 11,
      name: 'replayed_signature',
      expected: 403,
      send: requestId => {
        const headers = new Headers(
          replay.options.headers
        );

        headers.set('X-Request-Id', requestId);

        return fetcher(replay.url, {
          ...replay.options,
          headers,
          signal: AbortSignal.timeout(15000)
        });
      },
      validate: errorOnly('DEVICE_DENIED')
    }));
  } else {
    notRun(11, 'replayed_signature', 'HTTP 403');
  }

  // Use only a newly generated nonexistent test ID.
  // Never modify an existing user's memo in this check.
  await check(
    11, 'unsigned_test_update',
    testPath, 403,
    {
      mode: 'unsigned',
      method: 'PUT',
      body: {
        title: 'STAGE12 TEST',
        body: 'Synthetic test only'
      },
      validate: errorOnly('DEVICE_DENIED')
    }
  );

  await check(
    11, 'changed_signed_body',
    testPath, 403,
    {
      mode: 'signed',
      method: 'PUT',
      body: {
        title: 'STAGE12 TEST',
        body: 'Original synthetic content'
      },
      transform: (url, options, send) =>
        send(url, {
          ...options,
          body: JSON.stringify({
            title: 'STAGE12 TEST',
            body: 'Modified synthetic content'
          })
        }),
      validate: errorOnly('DEVICE_DENIED')
    }
  );

  // Server fixture results are not live engine decisions.
  try {
    const response = await fetcher('/api/operations', {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) throw new Error();

    const report = await response.json();

    if (report.schema !== 'byte-back.operations.v1') {
      throw new Error();
    }

    for (const item of report.policy.decisions) {
      rows.push({
        stage: 6,
        name: item.name,
        source: 'server_fixture',
        expected: item.expected,
        observed: item.observed,
        result: item.passed ? 'PASS' : 'FAIL',
        requestId: item.requestId,
        serverRequestId: report.requestId,
        checkedAt: item.checkedAt
      });
    }

    for (const item of report.detection) {
      rows.push({
        stage: 9,
        name: 'detect_' + item.eventCount,
        source: 'server_fixture',
        expected: item.expected,
        observed: item.observed,
        result: item.passed ? 'PASS' : 'FAIL',
        requestId: item.requestId,
        serverRequestId: report.requestId,
        checkedAt: item.checkedAt
      });
    }
  } catch {
    notRun(6, 'server_policy_fixtures', 'fixture results');
    notRun(9, 'server_detection_fixtures', 'fixture results');
  }

  // Unavailable engine or DB evidence is never a pass.
  notRun(5, 'direct_database_permissions', 'deny');
  notRun(5, 'live_own_memo_crud', 'allow');
  notRun(7, 'live_engine_step_up', 'step_up / allow');
  notRun(8, 'live_engine_resource_scope', 'deny');
  notRun(9, 'actual_identity_revocation', 'deny');
  notRun(10, 'live_restore_integrity', 'verified restore');
  notRun(12, 'official_41_attacks', 'judge results');

  return rows;
}
