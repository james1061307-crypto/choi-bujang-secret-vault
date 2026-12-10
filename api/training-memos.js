import { createClient } from '@supabase/supabase-js';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    return response.status(500).json({ error: 'SERVER_CONFIGURATION_ERROR' });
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
