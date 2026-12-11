import { createClient } from '@supabase/supabase-js';
import { protectDeviceRoute } from './device-guard.mjs';
import { createLoginVerifier } from './verify-login.mjs';
import config from '../aleph.config.json' with { type: 'json' };

export const RESTORE_ID =
  '8ec6ca59-94b9-4c8a-a308-266accfe879d';

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export function createRestoreHandler({
  verifyAuthorization,
  clientFactory = createClient,
} = {}) {
  let verifier;

  return async function restore(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Resource-Id', 'memo.restore');

    const send = (status, body) =>
      response.status(status).json(body);

    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return send(405, {
        error: 'METHOD_NOT_ALLOWED'
      });
    }

    const authorization = request.headers?.authorization;

    if (typeof authorization !== 'string' || !authorization) {
      return send(401, { error: 'UNAUTHORIZED' });
    }

    const {
      SUPABASE_URL,
      SUPABASE_SECRET_KEY
    } = process.env;

    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      return send(500, {
        error: 'SERVER_CONFIGURATION_ERROR'
      });
    }

    try {
      const url = new URL(SUPABASE_URL);
      const issuer = new URL(config.identityProvider.issuer);

      if (
        url.protocol !== 'https:' ||
        url.origin !== issuer.origin ||
        url.pathname !== '/' ||
        url.username || url.password ||
        url.search || url.hash
      ) {
        throw new Error('invalid_server_url');
      }
    } catch {
      return send(500, {
        error: 'SERVER_CONFIGURATION_ERROR'
      });
    }

    let principal;

    try {
      verifier ??= verifyAuthorization ??
        createLoginVerifier({
          config,
          supabaseSecretKey: SUPABASE_SECRET_KEY
        });

      principal = await verifier(authorization);
    } catch {
      principal = null;
    }

    if (
      principal?.kind !== 'student' ||
      typeof principal.userId !== 'string' ||
      !UUID.test(principal.userId)
    ) {
      return send(401, { error: 'UNAUTHORIZED' });
    }

    const body = request.body ?? {};

    if (
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some(key => key !== 'id') ||
      Object.keys(request.query ?? {}).length !== 0
    ) {
      return send(400, {
        error: 'INVALID_RESTORE_REQUEST'
      });
    }

    if (
      body.id !== undefined &&
      body.id !== RESTORE_ID
    ) {
      return send(403, {
        error: 'RECOVERY_DENIED'
      });
    }

    try {
      const supabase = clientFactory(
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

      const { data, error } = await supabase.rpc(
        'restore_stage10_memo',
        {
          p_memo_id: RESTORE_ID,
          p_owner_id: principal.userId
        }
      );

      if (error?.code === '42501') {
        return send(403, {
          error: 'RECOVERY_DENIED'
        });
      }

      if (
        error ||
        data?.id !== RESTORE_ID ||
        data?.restored !== true
      ) {
        return send(502, {
          error: 'RECOVERY_FAILED'
        });
      }

      return send(200, {
        id: RESTORE_ID,
        restored: true
      });
    } catch {
      return send(502, {
        error: 'RECOVERY_FAILED'
      });
    }
  };
}

export const restoreHandler = protectDeviceRoute(
  createRestoreHandler(), {
    methods: ['POST'],
    path: '/api/restore-memo',
    resourceId: 'memo.restore'
  }
);
