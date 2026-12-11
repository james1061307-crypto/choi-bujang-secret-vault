import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from './verify-login.mjs';
import {
  deviceFingerprint,
  verifyDeviceRequest
} from './device-security.mjs';
import config from '../aleph.config.json' with { type: 'json' };

let loginVerifier;

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  const send = (status, body) =>
    response.status(status).json(body);

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return send(405, { error: 'METHOD_NOT_ALLOWED' });
  }

  const authorization = request.headers?.authorization;

  if (
    typeof authorization !== 'string' ||
    !authorization
  ) {
    return send(401, { error: 'UNAUTHORIZED' });
  }

  try {
    const {
      SUPABASE_URL,
      SUPABASE_SECRET_KEY
    } = process.env;

    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      return send(503, {
        error: 'SERVER_CONFIGURATION_ERROR'
      });
    }

    const url = new URL(SUPABASE_URL);
    const issuer = new URL(config.identityProvider.issuer);

    if (
      url.protocol !== 'https:' ||
      url.origin !== issuer.origin ||
      url.pathname !== '/' ||
      url.username || url.password ||
      url.search || url.hash
    ) {
      return send(503, {
        error: 'SERVER_CONFIGURATION_ERROR'
      });
    }

    loginVerifier ??= createLoginVerifier({
      config,
      supabaseSecretKey: SUPABASE_SECRET_KEY
    });

    const principal = await loginVerifier(authorization);

    if (principal?.kind !== 'student') {
      return send(401, { error: 'UNAUTHORIZED' });
    }

    const supabase = createClient(
      SUPABASE_URL,
      SUPABASE_SECRET_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false
        }
      }
    );

    const body = request.body;

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return send(400, { error: 'INVALID_REQUEST' });
    }

    if (body.action === 'request') {
      if (
        Object.keys(body).length !== 2 ||
        !Object.hasOwn(body, 'publicKey')
      ) {
        return send(400, { error: 'INVALID_REQUEST' });
      }

      let deviceId;

      try {
        deviceId = deviceFingerprint(body.publicKey);
      } catch {
        return send(400, { error: 'INVALID_PUBLIC_KEY' });
      }

      const { data, error } = await supabase.rpc(
        'stage11_request_device',
        {
          p_owner_id: principal.userId,
          p_public_key: body.publicKey
        }
      );

      if (
        error ||
        data?.deviceId !== deviceId ||
        !['pending', 'approved', 'revoked', 'expired']
          .includes(data.status)
      ) {
        return send(403, { error: 'DEVICE_DENIED' });
      }

      return send(200, {
        deviceId: data.deviceId,
        status: data.status,
        expiresAt: data.expiresAt
      });
    }

    if (body.action === 'status') {
      if (
        Object.keys(body).length !== 2 ||
        typeof body.deviceId !== 'string' ||
        !/^[0-9a-f]{64}$/u.test(body.deviceId)
      ) {
        return send(400, { error: 'INVALID_REQUEST' });
      }

      const { data, error } = await supabase.rpc(
        'stage11_lookup_device',
        {
          p_owner_id: principal.userId,
          p_device_id: body.deviceId
        }
      );

      if (
        error ||
        data?.deviceId !== body.deviceId ||
        !['pending', 'approved', 'revoked', 'expired']
          .includes(data.status)
      ) {
        return send(403, { error: 'DEVICE_DENIED' });
      }

      return send(200, {
        deviceId: data.deviceId,
        status: data.status,
        expiresAt: data.expiresAt
      });
    }

    if (body.action === 'confirm') {
      if (Object.keys(body).length !== 1) {
        return send(400, { error: 'INVALID_REQUEST' });
      }

      const valid = await verifyDeviceRequest(
        request,
        principal,
        supabase
      );

      if (!valid) {
        return send(403, { error: 'DEVICE_DENIED' });
      }

      return send(200, {
        status: 'approved',
        verified: true
      });
    }

    return send(400, { error: 'INVALID_REQUEST' });
  } catch {
    return send(503, { error: 'DEVICE_UNAVAILABLE' });
  }
}
