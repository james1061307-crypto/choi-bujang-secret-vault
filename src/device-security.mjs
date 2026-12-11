import {
  createHash,
  createPublicKey,
  verify
} from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const DEVICE_ID = /^[0-9a-f]{64}$/u;

export function parseDevicePublicKey(value) {
  if (
    typeof value !== 'string' ||
    !/^[A-Za-z0-9_-]{100,200}$/u.test(value)
  ) {
    throw new Error('INVALID_PUBLIC_KEY');
  }

  const key = createPublicKey({
    key: Buffer.from(value, 'base64url'),
    format: 'der',
    type: 'spki'
  });

  if (
    key.asymmetricKeyType !== 'ec' ||
    key.asymmetricKeyDetails?.namedCurve !== 'prime256v1' ||
    key.export({
      format: 'der',
      type: 'spki'
    }).toString('base64url') !== value
  ) {
    throw new Error('INVALID_PUBLIC_KEY');
  }

  return key;
}

export function deviceFingerprint(publicKey) {
  parseDevicePublicKey(publicKey);

  return createHash('sha256')
    .update(publicKey, 'utf8')
    .digest('hex');
}

export function proofMessage({
  deviceId,
  nonce,
  signedAt,
  method,
  path,
  authorization,
  body
}) {
  return JSON.stringify([
    'byte-back.device-proof.v1',
    deviceId,
    nonce,
    signedAt,
    method,
    path,
    authorization,
    body ?? null
  ]);
}

export async function verifyDeviceRequest(
  request,
  principal,
  supabase,
  now = Date.now()
) {
  try {
    if (
      principal?.kind !== 'student' ||
      typeof principal.userId !== 'string'
    ) return false;

    const headers = request.headers ?? {};

    const deviceId = headers['x-device-id'];
    const nonce = headers['x-device-nonce'];
    const signedAt = headers['x-device-time'];
    const signature = headers['x-device-signature'];
    const authorization = headers.authorization;

    if (
      typeof deviceId !== 'string' ||
      !DEVICE_ID.test(deviceId) ||
      typeof nonce !== 'string' ||
      !UUID.test(nonce) ||
      typeof signedAt !== 'string' ||
      typeof signature !== 'string' ||
      !/^[A-Za-z0-9_-]{86}$/u.test(signature) ||
      typeof authorization !== 'string'
    ) return false;

    const time = Date.parse(signedAt);

    if (
      !Number.isFinite(time) ||
      new Date(time).toISOString() !== signedAt ||
      Math.abs(now - time) > 60000
    ) return false;

    const method = request.method;
    const path = request.url;

    if (
      !['GET', 'POST', 'PUT', 'DELETE'].includes(method) ||
      typeof path !== 'string' ||
      !/^\/api\/[A-Za-z0-9/_-]+$/u.test(path) ||
      path.includes('//')
    ) return false;

    let body = request.body ?? null;

    if (['GET', 'DELETE'].includes(method)) {
      if (body !== null) return false;
    } else if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return false;
    }

    const lookup = await supabase.rpc(
      'stage11_lookup_device',
      {
        p_owner_id: principal.userId,
        p_device_id: deviceId
      }
    );

    const device = lookup.data;

    if (
      lookup.error ||
      device?.deviceId !== deviceId ||
      device.status !== 'approved' ||
      !Number.isFinite(Date.parse(device.expiresAt)) ||
      Date.parse(device.expiresAt) <= now ||
      deviceFingerprint(device.publicKey) !== deviceId
    ) return false;

    const message = proofMessage({
      deviceId,
      nonce,
      signedAt,
      method,
      path,
      authorization,
      body
    });

    const signatureBytes = Buffer.from(
      signature,
      'base64url'
    );

    if (
      signatureBytes.length !== 64 ||
      signatureBytes.toString('base64url') !== signature
    ) return false;

    const verified = verify(
      'sha256',
      Buffer.from(message, 'utf8'),
      {
        key: parseDevicePublicKey(device.publicKey),
        dsaEncoding: 'ieee-p1363'
      },
      signatureBytes
    );

    if (!verified) return false;

    const consumed = await supabase.rpc(
      'stage11_consume_nonce',
      {
        p_owner_id: principal.userId,
        p_device_id: deviceId,
        p_nonce: nonce,
        p_signed_at: signedAt
      }
    );

    return !consumed.error && consumed.data === true;
  } catch {
    return false;
  }
}
