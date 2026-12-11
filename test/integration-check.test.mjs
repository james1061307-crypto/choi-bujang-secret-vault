import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  measureRequest,
  runIntegrationChecks
} from '../src/integration-check.mjs';

test('actual expected HTTP response is recorded', async () => {
  const result = await measureRequest({
    stage: 5,
    name: 'fixture',
    expected: 401,
    send: async () => new Response(
      JSON.stringify({ error: 'UNAUTHORIZED' }),
      {
        status: 401,
        headers: {
          'x-vercel-id': 'fixture-request-id'
        }
      }
    ),
    validate: async response =>
      (await response.json()).error === 'UNAUTHORIZED'
  });

  assert.equal(result.result, 'PASS');
  assert.equal(result.observed, 'HTTP 401');
  assert.equal(result.serverRequestId, 'fixture-request-id');
  assert.ok(result.requestId);
  assert.ok(result.checkedAt);
});

test('unexpected successful access is a failure', async () => {
  const result = await measureRequest({
    stage: 11,
    name: 'fixture',
    expected: 403,
    send: async () => new Response('{}', {
      status: 200
    })
  });

  assert.equal(result.result, 'FAIL');
  assert.equal(result.observed, 'HTTP 200');
});

test('incorrect denial body is not a pass', async () => {
  const result = await measureRequest({
    stage: 3,
    name: 'fixture',
    expected: 401,
    send: async () => new Response(
      JSON.stringify({ error: 'WRONG_ERROR' }),
      { status: 401 }
    ),
    validate: async response =>
      (await response.json()).error === 'UNAUTHORIZED'
  });

  assert.equal(result.result, 'FAIL');
});

test('network failure is recorded as error', async () => {
  const result = await measureRequest({
    stage: 11,
    name: 'fixture',
    expected: 403,
    send: async () => {
      throw new Error('Synthetic network failure');
    }
  });

  assert.equal(result.result, 'ERROR');
  assert.equal(result.observed, 'REQUEST_ERROR');
});

test('response contents are not copied into report', async () => {
  const result = await measureRequest({
    stage: 5,
    name: 'fixture',
    expected: 200,
    send: async () => new Response(
      JSON.stringify({
        body: 'SYNTHETIC_PRIVATE_CONTENT'
      }),
      { status: 200 }
    )
  });

  assert.ok(
    !JSON.stringify(result).includes(
      'SYNTHETIC_PRIVATE_CONTENT'
    )
  );
});

test('integration requires authenticated device context', async () => {
  await assert.rejects(
    runIntegrationChecks({
      session: null,
      device: null
    }),
    /APPROVED_DEVICE_REQUIRED/
  );
});
