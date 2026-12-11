export function supabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Store database is not configured');
  return { url, key };
}

export async function supabaseRequest(path, options = {}) {
  const { url, key } = supabaseConfig();
  const headers = {
    apikey: key,
    'Content-Type': 'application/json',
    ...options.headers,
  };
  // New Supabase sb_secret_* keys are opaque API keys, not JWTs. Send them
  // only in apikey; retain Bearer for legacy JWT service_role keys.
  if (key.startsWith('sb_')) delete headers.Authorization;
  else headers.Authorization = `Bearer ${key}`;
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers,
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Store database request failed (${response.status}): ${body}`);
  return body ? JSON.parse(body) : null;
}

export async function supabasePublicRequest(path, options = {}) {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Public store database access is not configured');
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Public catalog request failed (${response.status}): ${body}`);
  return body ? JSON.parse(body) : null;
}

export function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8').send(JSON.stringify(body));
}
