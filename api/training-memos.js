import { createClient } from '@supabase/supabase-js';
import { protectDeviceRoute } from '../src/device-guard.mjs';
import { createLoginVerifier } from '../src/verify-login.mjs';
import config from '../aleph.config.json' with { type: 'json' };

let verifyLoginAuthorization;

function getLoginVerifier(supabaseSecretKey) {
  if (!verifyLoginAuthorization) {
    verifyLoginAuthorization = createLoginVerifier({ config, supabaseSecretKey });
  }
  return verifyLoginAuthorization;
}

async function handler(request, response) {
  response.setHeader('X-Resource-Id', 'class.notice');
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  const authorization = request.headers?.authorization;
  if (typeof authorization !== 'string' || !authorization) {
    return response.status(401).json({ error: 'UNAUTHORIZED' });
  }

  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    return response.status(500).json({ error: 'SERVER_CONFIGURATION_ERROR' });
  }

  let supabaseUrl;
  try {
    supabaseUrl = new URL(SUPABASE_URL);
  } catch {
    return response.status(500).json({ error: 'SERVER_CONFIGURATION_ERROR' });
  }
  const issuerUrl = new URL(config.identityProvider.issuer);
  if (supabaseUrl.protocol !== 'https:' || supabaseUrl.pathname !== '/'
      || supabaseUrl.origin !== issuerUrl.origin) {
    return response.status(500).json({ error: 'SERVER_CONFIGURATION_ERROR' });
  }

  const principal = await getLoginVerifier(SUPABASE_SECRET_KEY)(authorization);
  if (principal?.kind !== 'student') {
    return response.status(401).json({ error: 'UNAUTHORIZED' });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  const { data, error } = await supabase
    .from('training_memos')
    .select('title, content')
    .is('owner_id', null)
    .order('created_at', { ascending: true })
    .limit(4);

  if (error) {
    return response.status(502).json({ error: 'MEMOS_UNAVAILABLE' });
  }
  return response.status(200).json({ notes: data });
}

export default protectDeviceRoute(handler, {
  methods: ['GET'],
  path: '/api/training-memos',
  resourceId: 'class.notice'
});
