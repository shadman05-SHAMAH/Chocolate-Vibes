import { json, supabaseRequest } from '../lib/supabase.js';

const allowedEvents = new Set(['page_view', 'add_to_bag']);
const allowedPaths = new Set(['/', '/shop', '/collections', '/kunafa', '/story', '/gifts']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const event = req.body?.event;
  const path = req.body?.path;
  if (!allowedEvents.has(event) || !allowedPaths.has(path)) return json(res, 400, { error: 'Invalid analytics event.' });
  try {
    await supabaseRequest('rpc/record_store_event', { method: 'POST', body: JSON.stringify({ p_event: event, p_path: path }) });
    return json(res, 200, { ok: true });
  } catch (error) {
    console.error(error.message);
    return json(res, 503, { error: 'Analytics is temporarily unavailable.' });
  }
}
