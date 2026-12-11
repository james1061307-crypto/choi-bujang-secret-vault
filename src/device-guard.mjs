import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from './verify-login.mjs';
import { verifyDeviceRequest } from './device-security.mjs';
import config from '../aleph.config.json' with { type: 'json' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export function protectDeviceRoute(handler, {
  methods,
  path,
  resourceId,
  verifyAuthorization,
  clientFactory = createClient
}) {
  let loginVerifier;

  return async function protectedHandler(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Resource-Id', resourceId);

    const send = (status, error) =>
      response.status(status).json({ error });

    if (!methods.includes(request.method)) {
      response.setHeader('Allow', methods.join(', '));
      return send(405, 'METHOD_NOT_ALLOWED');
    }

    const authorization = request.headers?.authorization;

    if (
      typeof authorization !== 'string' ||
      !authorization
    ) {
      return send(401, 'UNAUTHORIZED');
    }

    const {
      SUPABASE_URL,
      SUPABASE_SECRET_KEY
    } = process.env;

    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      return send(500, 'SERVER_CONFIGURATION_ERROR');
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
        return send(500, 'SERVER_CONFIGURATION_ERROR');
      }
    } catch {
      return send(500, 'SERVER_CONFIGURATION_ERROR');
    }

    let principal;

    try {
      loginVerifier ??= verifyAuthorization ??
        createLoginVerifier({
          config,
          supabaseSecretKey: SUPABASE_SECRET_KEY
        });

      principal = await loginVerifier(authorization);
    } catch {
      principal = null;
    }

    if (
      principal?.kind !== 'student' ||
      typeof principal.userId !== 'string' ||
      !UUID.test(principal.userId)
    ) {
      return send(401, 'UNAUTHORIZED');
    }

    if (path.endsWith('/:id')) {
      const id = request.query?.id;

      if (
        typeof id !== 'string' ||
        !UUID.test(id) ||
        Object.keys(request.query ?? {}).length !== 1 ||
        request.url !== path.replace(':id', id)
      ) {
        return send(403, 'DEVICE_DENIED');
      }
    } else if (
      request.url !== path ||
      Object.keys(request.query ?? {}).length !== 0
    ) {
      return send(403, 'DEVICE_DENIED');
    }

    let valid = false;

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

      valid = await verifyDeviceRequest(
        request,
        principal,
        supabase
      );
    } catch {
      valid = false;
    }

    if (valid !== true) {
      return send(403, 'DEVICE_DENIED');
    }

    return handler(request, response);
  };
}
