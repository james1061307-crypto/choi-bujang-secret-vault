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

test('training memos route queries four rows and returns no server key', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SECRET_KEY;
  const previousFetch = globalThis.fetch;
  const serverKey = 'test-only-secret';
  let requestUrl;
  try {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SECRET_KEY = serverKey;
    globalThis.fetch = async (input) => {
      requestUrl = new URL(String(input));
      return new Response(JSON.stringify([
        { title: '가상 메모', content: '가상 내용' },
      ]), { status: 200, headers: { 'content-type': 'application/json' } });
    };

    const response = createResponse();
    await handler({ method: 'GET' }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(requestUrl.pathname, '/rest/v1/training_memos');
    assert.equal(requestUrl.searchParams.get('select'), 'title,content');
    assert.equal(requestUrl.searchParams.get('owner_id'), 'is.null');
    assert.equal(requestUrl.searchParams.get('order'), 'created_at.asc');
    assert.equal(requestUrl.searchParams.get('limit'), '4');
    assert.deepEqual(response.body.notes, [{ title: '가상 메모', content: '가상 내용' }]);
    assert.equal(JSON.stringify(response.body).includes(serverKey), false);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousKey;
  }
});

test('training memos route rejects other methods and missing server configuration', async () => {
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
    await handler({ method: 'GET' }, configResponse);
    assert.equal(configResponse.statusCode, 500);
    assert.deepEqual(configResponse.body, { error: 'SERVER_CONFIGURATION_ERROR' });
  } finally {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousKey;
  }
});
