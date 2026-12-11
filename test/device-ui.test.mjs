import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';

import {
  createDeviceSession
} from '../src/device-ui.mjs';

import {
  deviceFingerprint,
  verifyDeviceRequest
} from '../src/device-security.mjs';

test('browser key and server verifier agree', async () => {
  const device = await createDeviceSession();

  assert.equal(
    deviceFingerprint(device.publicKey),
    device.deviceId
  );

  assert.deepEqual(
    Object.keys(device).sort(),
    ['deviceId', 'publicKey', 'signedFetch'].sort()
  );
});

test('browser signature verifies on server', async () => {
  const device = await createDeviceSession();

  const principal = {
    kind: 'student',
    userId: randomUUID()
  };

  const supabase = {
    async rpc(name) {
      if (name === 'stage11_lookup_device') {
        return {
          error: null,
          data: {
            deviceId: device.deviceId,
            publicKey: device.publicKey,
            status: 'approved',
            expiresAt: new Date(
              Date.now() + 600000
            ).toISOString()
          }
        };
      }

      if (name === 'stage11_consume_nonce') {
        return { error: null, data: true };
      }

      throw new Error('Unexpected RPC');
    }
  };

  const valid = await device.signedFetch(
    '/api/memos/' + randomUUID(),
    {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer synthetic-test',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: 'Test',
        body: 'Original'
      })
    },
    async (url, options) => {
      return verifyDeviceRequest({
        url,
        method: options.method,
        headers: Object.fromEntries(options.headers),
        body: JSON.parse(options.body)
      }, principal, supabase);
    }
  );

  assert.equal(valid, true);
});

test('browser signer rejects foreign URLs', async () => {
  const device = await createDeviceSession();

  await assert.rejects(
    device.signedFetch('https://example.invalid/api/memos'),
    /INVALID_REQUEST_PATH/
  );
});
