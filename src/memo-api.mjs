import { randomUUID } from 'node:crypto';
import { protectDeviceRoute } from './device-guard.mjs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from './verify-login.mjs';
import config from '../aleph.config.json' with { type: 'json' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
let verifyLoginAuthorization;

function getLoginVerifier(supabaseSecretKey) {
  if (!verifyLoginAuthorization) {
    verifyLoginAuthorization = createLoginVerifier({ config, supabaseSecretKey });
  }
  return verifyLoginAuthorization;
}

function send(response, status, body) {
  return response.status(status).json(body);
}


function isInstructor(userId) {
  const configured = process.env.INSTRUCTOR_USER_IDS;

  if (typeof configured !== 'string' || !configured.trim()) {
    return false;
  }

  const ids = configured.split(',').map(id => id.trim());

  if (!ids.every(id => UUID.test(id))) {
    return false;
  }

  return ids.some(id =>
    id.toLowerCase() === userId.toLowerCase()
  );
}

function denyResource(response, status, reason) {
  console.warn('[resource-access] ' + reason);
  return send(response, status, { error: reason });
}

function validMemo(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)
      || Object.hasOwn(input, 'owner_id')
      || (input.id !== undefined && (typeof input.id !== 'string' || !UUID.test(input.id)))
      || typeof input.title !== 'string' || !input.title.trim()
      || input.title.length > 200
      || typeof input.body !== 'string' || !input.body.trim()
      || input.body.length > 10000) {
    return null;
  }
  return { id: input.id, title: input.title.trim(), body: input.body };
}

function apiMemo(row) {
  return { id: row.id, title: row.title, body: row.content };
}

export function createMemoHandlers({
  verifyAuthorization,
  clientFactory = createClient,
} = {}) {
  async function authorize(request, response) {
    const authorization = request.headers?.authorization;
    if (typeof authorization !== 'string' || !authorization) {
      send(response, 401, { error: 'UNAUTHORIZED' });
      return null;
    }

    const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      send(response, 500, { error: 'SERVER_CONFIGURATION_ERROR' });
      return null;
    }

    let supabaseUrl;
    try {
      supabaseUrl = new URL(SUPABASE_URL);
    } catch {
      send(response, 500, { error: 'SERVER_CONFIGURATION_ERROR' });
      return null;
    }
    const issuerUrl = new URL(config.identityProvider.issuer);
    if (supabaseUrl.protocol !== 'https:' || supabaseUrl.pathname !== '/'
        || supabaseUrl.origin !== issuerUrl.origin) {
      send(response, 500, { error: 'SERVER_CONFIGURATION_ERROR' });
      return null;
    }

    let principal;
    try {
      principal = verifyAuthorization
        ? await verifyAuthorization(authorization)
        : await getLoginVerifier(SUPABASE_SECRET_KEY)(authorization);
    } catch {
      principal = null;
    }
    if (principal?.kind !== 'student' || typeof principal.userId !== 'string'
        || !UUID.test(principal.userId)) {
      send(response, 401, { error: 'UNAUTHORIZED' });
      return null;
    }

    return {
      userId: principal.userId,
      supabase: clientFactory(SUPABASE_URL, SUPABASE_SECRET_KEY, {
        auth: {
          autoRefreshToken: false,
          detectSessionInUrl: false,
          persistSession: false,
        },
      }),
    };
  }

  async function collection(request, response) {
    response.setHeader('X-Resource-Id', 'memo.collection');
    response.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'POST'].includes(request.method)) {
      response.setHeader('Allow', 'GET, POST');
      return send(response, 405, { error: 'METHOD_NOT_ALLOWED' });
    }

    const context = await authorize(request, response);
    if (!context) return;

    if (request.method === 'GET') {
      try {
        const { data, error } = await context.supabase
          .from('training_memos')
          .select('id, title, content')
          .eq('owner_id', context.userId)
          .order('created_at', { ascending: true });
        if (error || !Array.isArray(data)) {
          return send(response, 502, { error: 'MEMOS_UNAVAILABLE' });
        }
        return send(response, 200, data.map(apiMemo));
      } catch {
        return send(response, 502, { error: 'MEMOS_UNAVAILABLE' });
      }
    }

    const memo = validMemo(request.body);
    if (!memo) return send(response, 400, { error: 'INVALID_MEMO' });
    const id = memo.id ?? randomUUID();
    try {
      const { data, error } = await context.supabase
        .from('training_memos')
        .insert({
          id,
          owner_id: context.userId,
          title: memo.title,
          content: memo.body,
        })
        .select('id')
        .single();
      if (error?.code === '23505') return send(response, 409, { error: 'MEMO_ID_CONFLICT' });
      if (error || !data?.id) return send(response, 502, { error: 'MEMO_SAVE_FAILED' });
      return send(response, 201, { id: data.id });
    } catch {
      return send(response, 502, { error: 'MEMO_SAVE_FAILED' });
    }
  }

  async function item(request, response) {
    response.setHeader('X-Resource-Id', 'memo.item');
    response.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'PUT', 'DELETE'].includes(request.method)) {
      response.setHeader('Allow', 'GET, PUT, DELETE');
      return send(response, 405, { error: 'METHOD_NOT_ALLOWED' });
    }

    const context = await authorize(request, response);
    if (!context) return;
    const id = request.query?.id;
    if (typeof id !== 'string' || !UUID.test(id)) {
      return send(response, 400, { error: 'INVALID_MEMO_ID' });
    }

    if (request.method === 'GET') {
      try {
        const { data, error } = await context.supabase
          .from('training_memos')
          .select('id, title, content')
          .eq('id', id)
          .eq('owner_id', context.userId)
          .maybeSingle();
        if (error) return send(response, 502, { error: 'MEMOS_UNAVAILABLE' });
        if (!data) return denyResource(response, 404, 'NOT_FOUND');
        return send(response, 200, apiMemo(data));
      } catch {
        return send(response, 502, { error: 'MEMOS_UNAVAILABLE' });
      }
    }

    if (request.method === 'PUT') {
      const memo = validMemo(request.body);
      if (!memo) return send(response, 400, { error: 'INVALID_MEMO' });
      try {
        const { data, error } = await context.supabase
          .from('training_memos')
          .update({
            owner_id: context.userId,
            title: memo.title,
            content: memo.body,
          })
          .eq('id', id)
          .eq('owner_id', context.userId)
          .select('id, title, content')
          .maybeSingle();
        if (error) return send(response, 502, { error: 'MEMO_UPDATE_FAILED' });
        if (!data) return denyResource(response, 404, 'NOT_FOUND');
        return send(response, 200, apiMemo(data));
      } catch {
        return send(response, 502, { error: 'MEMO_UPDATE_FAILED' });
      }
    }

    try {
      const { data, error } = await context.supabase
        .from('training_memos')
        .delete()
        .eq('id', id)
        .eq('owner_id', context.userId)
        .select('id')
        .maybeSingle();
      if (error) return send(response, 502, { error: 'MEMO_DELETE_FAILED' });
      if (!data) return denyResource(response, 404, 'NOT_FOUND');
      return send(response, 200, { id: data.id });
    } catch {
      return send(response, 502, { error: 'MEMO_DELETE_FAILED' });
    }
  }


  async function noticeAdmin(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Resource-Id', 'class.notice.admin');

    if (request.method !== 'PUT') {
      response.setHeader('Allow', 'PUT');

      return denyResource(
        response, 405, 'METHOD_NOT_ALLOWED'
      );
    }

    const context = await authorize(request, response);
    if (!context) return;

    // Only verified users explicitly approved by the server.
    if (!isInstructor(context.userId)) {
      return denyResource(
        response, 403, 'INSTRUCTOR_REQUIRED'
      );
    }

    const id = request.query?.id;

    if (typeof id !== 'string' || !UUID.test(id)) {
      return denyResource(
        response, 400, 'INVALID_MEMO_ID'
      );
    }

    const memo = validMemo(request.body);

    if (!memo || (memo.id !== undefined && memo.id !== id)) {
      return denyResource(
        response, 400, 'INVALID_MEMO'
      );
    }

    try {
      const { data, error } = await context.supabase
        .from('training_memos')
        .update({
          title: memo.title,
          content: memo.body,
        })
        .eq('id', id)
        .is('owner_id', null)
        .select('id')
        .maybeSingle();

      if (error) {
        return send(response, 502, {
          error: 'NOTICE_UPDATE_FAILED'
        });
      }

      if (!data) {
        return denyResource(
          response, 404, 'NOT_FOUND'
        );
      }

      return send(response, 200, { id: data.id });
    } catch {
      return send(response, 502, {
        error: 'NOTICE_UPDATE_FAILED'
      });
    }
  }

  return { collection, item, noticeAdmin };
}

const handlers = createMemoHandlers();
export const collectionHandler = protectDeviceRoute(
  handlers.collection, {
    methods: ['GET', 'POST'],
    path: '/api/memos',
    resourceId: 'memo.collection'
  }
);

export const itemHandler = protectDeviceRoute(
  handlers.item, {
    methods: ['GET', 'PUT', 'DELETE'],
    path: '/api/memos/:id',
    resourceId: 'memo.item'
  }
);

export const noticeAdminHandler = protectDeviceRoute(
  handlers.noticeAdmin, {
    methods: ['PUT'],
    path: '/api/admin/training-memos/:id',
    resourceId: 'class.notice.admin'
  }
);
