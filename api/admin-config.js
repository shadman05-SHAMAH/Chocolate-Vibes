import { json } from '../lib/supabase.js';

export default function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return json(res, 503, { error: 'The store dashboard is not configured yet.' });
  return json(res, 200, { url, anonKey });
}
