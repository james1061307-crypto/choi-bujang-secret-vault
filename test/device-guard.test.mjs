import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';

import {
  protectDeviceRoute
} from '../src/device-guard.mjs';

import {
  createDeviceSession
} from '../src/device-ui.mjs';

import config from '../aleph.config.json' with { type: 'json' };

process.env.SUPABASE_URL =
  new URL(config.identityProvider.issuer).origin;

process.env.SUPABASE_SECRET_KEY = 'unit-test-only';

async function fixture(status = 'approved') {
  const device = await createDeviceSession();

  const principal = {
    kind: 'student',
    userId: randomUUID()
  };

  const id = randomUUID();
  const path = '/api/memos/' + id;

  let calls = 0;
  const used = new Set();

  const supabase = {
    async rpc(name, args) {
      if (name === 'stage11_lookup_device') {
        return {
          error: null,
          data: {
            deviceId: device.deviceId,
            publicKey: device.publicKey,
            status,
            expiresAt: new Date(
              Date.now() + 600000
            ).toISOString()
          }
        };
      }

      if (name === 'stage11_consume_nonce') {
        if (used.has(args.p_nonce)) {
          return { data: false, error: null };
        }

        used.add(args.p_nonce);

        return { data: true, error: null };
      }

      throw new Error('Unexpected RPC');
    }
  };

  const handler = protectDeviceRoute(
    async (request, response) => {
      calls++;
      return response.status(200).json({
        handled: true
      });
    },
    {
      methods: ['GET', 'PUT', 'DELETE'],
      path: '/api/memos/:id',
      resourceId: 'memo.item',
      verifyAuthorization: async value =>
        value === 'Bearer synthetic-test'
          ? principal
          : null,
      clientFactory: () => supabase
    }
  );

  const request = await device.signedFetch(
    path,
    {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer synthetic-test',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: 'Fixture',
        body: 'Original'
      })
    },
    async (url, options) => ({
      url,
      method: options.method,
      headers: Object.fromEntries(options.headers),
      query: { id },
      body: JSON.parse(options.body)
    })
  );

  async function run() {
    const result = {};

    await handler(request, {
      setHeader() {},
      status(code) {
        result.status = code;
        return {
          json(body) {
            result.body = body;
            return result;
          }
        };
      }
    });

    return result;
  }

  return {
    request,
    run,
    calls: () => calls
  };
}

test('approved signed request reaches protected handler', async () => {
  const f = await fixture();
  assert.equal((await f.run()).status, 200);
  assert.equal(f.calls(), 1);
});

test('missing signature cannot reach protected handler', async () => {
  const f = await fixture();
  delete f.request.headers['x-device-signature'];
  assert.equal((await f.run()).status, 403);
  assert.equal(f.calls(), 0);
});

test('pending device cannot reach protected handler', async () => {
  const f = await fixture('pending');
  assert.equal((await f.run()).status, 403);
  assert.equal(f.calls(), 0);
});

test('changed request body cannot reach handler', async () => {
  const f = await fixture();
  f.request.body.body = 'Modified';
  assert.equal((await f.run()).status, 403);
  assert.equal(f.calls(), 0);
});

test('changed request path cannot reach handler', async () => {
  const f = await fixture();
  const id = randomUUID();
  f.request.url = '/api/memos/' + id;
  f.request.query.id = id;
  assert.equal((await f.run()).status, 403);
  assert.equal(f.calls(), 0);
});

test('changed route parameter cannot reach handler', async () => {
  const f = await fixture();
  f.request.query.id = randomUUID();
  assert.equal((await f.run()).status, 403);
  assert.equal(f.calls(), 0);
});

test('replay cannot reach handler twice', async () => {
  const f = await fixture();
  assert.equal((await f.run()).status, 200);
  assert.equal((await f.run()).status, 403);
  assert.equal(f.calls(), 1);
});

test('invalid login cannot reach protected handler', async () => {
  const f = await fixture();
  f.request.headers.authorization = 'Bearer invalid';
  assert.equal((await f.run()).status, 401);
  assert.equal(f.calls(), 0);
});
