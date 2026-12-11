import { json, supabasePublicRequest } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  try {
    const products = await supabasePublicRequest('products?select=id,name,description,category,price,currency,image_url,inventory,active&active=eq.true&order=created_at.desc');
    return json(res, 200, products);
  } catch (error) {
    console.error(error.message);
    return json(res, 503, { error: 'Product catalog is temporarily unavailable.' });
  }
}
