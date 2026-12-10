import assert from 'node:assert/strict';
import { test } from 'node:test';
import handler from '../api/training-memos.js';

function createResponse() {
  const headers = new Map();
  return {
    headers,
    statusCode: undefined,
    body: undefined,
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    status(value) {
      this.statusCode = value;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
}

test('training memos route rejects missing and invalid authorization without memo data', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SECRET_KEY;
  const previousFetch = globalThis.fetch;
  let fetchCalled = false;
  try {
    process.env.SUPABASE_URL = 'https://bdjcehbhptrbzefwgtrh.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'test-server-only-key';
    globalThis.fetch = async () => {
      fetchCalled = true;
      throw new Error('Unexpected upstream request');
    };

    const missingResponse = createResponse();
    await handler({ method: 'GET', headers: {} }, missingResponse);
    assert.equal(missingResponse.statusCode, 401);
    assert.deepEqual(missingResponse.body, { error: 'UNAUTHORIZED' });

    const invalidResponse = createResponse();
    await handler({
      method: 'GET',
      headers: { authorization: 'Bearer malformed' },
      body: { userId: 'untrusted-user', role: 'authenticated' },
    }, invalidResponse);
    assert.equal(invalidResponse.statusCode, 401);
    assert.deepEqual(invalidResponse.body, { error: 'UNAUTHORIZED' });
    assert.equal(Object.hasOwn(invalidResponse.body, 'notes'), false);
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousKey;
  }
});

test('training memos route rejects other methods and reports missing server configuration', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SECRET_KEY;
  try {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    const methodResponse = createResponse();
    await handler({ method: 'POST' }, methodResponse);
    assert.equal(methodResponse.statusCode, 405);
    assert.equal(methodResponse.headers.get('allow'), 'GET');

    const configResponse = createResponse();
    await handler({ method: 'GET', headers: { authorization: 'Bearer malformed' } }, configResponse);
    assert.equal(configResponse.statusCode, 500);
    assert.deepEqual(configResponse.body, { error: 'SERVER_CONFIGURATION_ERROR' });
  } finally {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousKey;
  }
});
