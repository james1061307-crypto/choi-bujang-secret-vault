import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  generateKeyPairSync,
  randomUUID,
  sign
} from 'node:crypto';

import {
  deviceFingerprint,
  proofMessage,
  verifyDeviceRequest
} from '../src/device-security.mjs';

function fixture() {
  const keys = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1'
  });

  const publicKey = keys.publicKey.export({
    type: 'spki',
    format: 'der'
  }).toString('base64url');

  const deviceId = deviceFingerprint(publicKey);
  const now = Date.now();

  const principal = {
    kind: 'student',
    userId: randomUUID()
  };

  const device = {
    deviceId,
    publicKey,
    status: 'approved',
    expiresAt: new Date(now + 600000).toISOString()
  };

  const request = {
    method: 'PUT',
    url: '/api/memos/' + randomUUID(),
    body: { title: 'Test', body: 'Original' },
    headers: {
      authorization: 'Bearer synthetic-test',
      'x-device-id': deviceId,
      'x-device-nonce': randomUUID(),
      'x-device-time': new Date(now).toISOString()
    }
  };

  const message = proofMessage({
    deviceId,
    nonce: request.headers['x-device-nonce'],
    signedAt: request.headers['x-device-time'],
    method: request.method,
    path: request.url,
    authorization: request.headers.authorization,
    body: request.body
  });

  request.headers['x-device-signature'] = sign(
    'sha256',
    Buffer.from(message, 'utf8'),
    {
      key: keys.privateKey,
      dsaEncoding: 'ieee-p1363'
    }
  ).toString('base64url');

  const used = new Set();

  const supabase = {
    async rpc(name, args) {
      if (args.p_owner_id !== principal.userId) {
        return { data: null, error: null };
      }

      if (name === 'stage11_lookup_device') {
        return { data: device, error: null };
      }

      if (name === 'stage11_consume_nonce') {
        const nonce = args.p_nonce;

        if (used.has(nonce)) {
          return { data: false, error: null };
        }

        used.add(nonce);

        return { data: true, error: null };
      }

      throw new Error('Unexpected RPC');
    }
  };

  return {
    request,
    principal,
    device,
    supabase,
    now
  };
}

function check(f, principal = f.principal, now = f.now) {
  return verifyDeviceRequest(
    f.request,
    principal,
    f.supabase,
    now
  );
}

test('approved device with valid signature passes', async () => {
  const f = fixture();
  assert.equal(await check(f), true);
});

test('pending device is denied', async () => {
  const f = fixture();
  f.device.status = 'pending';
  assert.equal(await check(f), false);
});

test('revoked device is denied', async () => {
  const f = fixture();
  f.device.status = 'revoked';
  assert.equal(await check(f), false);
});

test('missing signature is denied', async () => {
  const f = fixture();
  delete f.request.headers['x-device-signature'];
  assert.equal(await check(f), false);
});

test('changed path is denied', async () => {
  const f = fixture();
  f.request.url = '/api/memos/' + randomUUID();
  assert.equal(await check(f), false);
});

test('changed body is denied', async () => {
  const f = fixture();
  f.request.body.body = 'Modified';
  assert.equal(await check(f), false);
});

test('changed method is denied', async () => {
  const f = fixture();
  f.request.method = 'POST';
  assert.equal(await check(f), false);
});

test('changed authorization is denied', async () => {
  const f = fixture();
  f.request.headers.authorization = 'Bearer different';
  assert.equal(await check(f), false);
});

test('signature replay is denied', async () => {
  const f = fixture();
  assert.equal(await check(f), true);
  assert.equal(await check(f), false);
});

test('expired signature is denied', async () => {
  const f = fixture();
  assert.equal(
    await check(f, f.principal, f.now + 61000),
    false
  );
});

test('other device owner is denied', async () => {
  const f = fixture();
  assert.equal(await check(f, {
    kind: 'student',
    userId: randomUUID()
  }), false);
});

test('expired device is denied', async () => {
  const f = fixture();
  f.device.expiresAt =
    new Date(f.now - 1000).toISOString();
  assert.equal(await check(f), false);
});
