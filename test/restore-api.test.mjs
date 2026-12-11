import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createRestoreHandler,
  RESTORE_ID
} from '../src/restore-api.mjs';

import config from '../aleph.config.json' with { type: 'json' };

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

process.env.SUPABASE_URL =
  new URL(config.identityProvider.issuer).origin;

process.env.SUPABASE_SECRET_KEY =
  'local-test-value';

async function invoke({
  method = 'POST',
  user = 'B',
  body = {},
  failure = false,
  invalidResult = false,
} = {}) {
  const calls = [];

  const handler = createRestoreHandler({
    verifyAuthorization: async authorization => {
      if (authorization === 'Bearer A') {
        return { kind: 'student', userId: USER_A };
      }

      if (authorization === 'Bearer B') {
        return { kind: 'student', userId: USER_B };
      }

      return null;
    },

    clientFactory: () => ({
      rpc: async (name, args) => {
        calls.push({ name, args });

        if (args.p_owner_id !== USER_B) {
          return { error: { code: '42501' } };
        }

        if (failure) {
          return { error: { code: 'XX000' } };
        }

        return {
          data: {
            id: RESTORE_ID,
            restored: !invalidResult
          }
        };
      }
    })
  });

  const response = {
    headers: {},
    statusCode: 0,
    body: null,

    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(value) {
      this.body = value;
      return this;
    }
  };

  await handler({
    method,
    headers: user
      ? { authorization: 'Bearer ' + user }
      : {},
    body,
    query: {}
  }, response);

  return { ...response, calls };
}

test('stage-ten denies anonymous restore', async () => {
  const result = await invoke({ user: null });
  assert.equal(result.statusCode, 401);
  assert.equal(result.calls.length, 0);
});

test('stage-ten denies invalid authentication', async () => {
  const result = await invoke({ user: 'invalid' });
  assert.equal(result.statusCode, 401);
  assert.equal(result.calls.length, 0);
});

test('stage-ten permits POST only', async () => {
  const result = await invoke({ method: 'GET' });
  assert.equal(result.statusCode, 405);
  assert.equal(result.calls.length, 0);
});

test('stage-ten rejects another owner', async () => {
  const result = await invoke({ user: 'A' });
  assert.equal(result.statusCode, 403);
});

test('stage-ten rejects forged owner input', async () => {
  const result = await invoke({
    user: 'A',
    body: { owner_id: USER_B }
  });

  assert.equal(result.statusCode, 400);
  assert.equal(result.calls.length, 0);
});

test('stage-ten rejects another memo ID', async () => {
  const result = await invoke({
    body: { id: USER_A }
  });

  assert.equal(result.statusCode, 403);
  assert.equal(result.calls.length, 0);
});

test('stage-ten restores only the configured B memo', async () => {
  const result = await invoke({
    body: { id: RESTORE_ID }
  });

  assert.equal(result.statusCode, 200);

  assert.deepEqual(result.calls, [{
    name: 'restore_stage10_memo',
    args: {
      p_memo_id: RESTORE_ID,
      p_owner_id: USER_B
    }
  }]);

  assert.deepEqual(result.body, {
    id: RESTORE_ID,
    restored: true
  });

  assert.equal(
    result.headers['cache-control'],
    'no-store'
  );
});

test('stage-ten fails closed on backup error', async () => {
  const result = await invoke({ failure: true });
  assert.equal(result.statusCode, 502);
});

test('stage-ten rejects unverified restore result', async () => {
  const result = await invoke({ invalidResult: true });
  assert.equal(result.statusCode, 502);
});
