import { json, supabaseRequest } from '../lib/supabase.js';

const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const customer = req.body?.customer || {};
  const name = clean(customer.name, 120);
  const email = clean(customer.email, 254).toLowerCase();
  const phone = clean(customer.phone, 40);
  const address = clean(customer.address, 1000);
  const notes = clean(customer.notes, 1000);
  const paymentMethod = req.body?.payment_method;
  const items = req.body?.items;
  if (!name || !emailPattern.test(email) || !phone || !address) return json(res, 400, { error: 'Please enter a valid name, email, phone number, and delivery address.' });
  if (!['cod', 'bkash_manual', 'nagad_manual'].includes(paymentMethod)) return json(res, 400, { error: 'Choose a supported payment method.' });
  if (!Array.isArray(items) || !items.length || items.length > 30) return json(res, 400, { error: 'Your bag is empty or contains too many different items.' });
  const quantities = new Map();
  for (const item of items) {
    const id = clean(item?.product_id, 50);
    const quantity = Number(item?.quantity);
    if (!/^[\da-f-]{36}$/i.test(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return json(res, 400, { error: 'One of the selected products or quantities is invalid.' });
    quantities.set(id, (quantities.get(id) || 0) + quantity);
  }
  try {
    const order = await supabaseRequest('rpc/place_store_order', { method: 'POST', body: JSON.stringify({ p_name: name, p_email: email, p_phone: phone, p_address: address, p_notes: notes, p_payment_method: paymentMethod, p_items: [...quantities].map(([product_id, quantity]) => ({ product_id, quantity })) }) });
    await supabaseRequest('rpc/record_store_event', { method: 'POST', body: JSON.stringify({ p_event: 'order_submitted', p_path: '/shop' }) }).catch(() => {});
    return json(res, 201, order);
  } catch (error) {
    console.error(error.message);
    if (/unavailable|insufficient stock|unsupported currency|invalid quantity/i.test(error.message)) return json(res, 409, { error: 'A product in your order is unavailable or no longer has the requested quantity. Please refresh the shop and try again.' });
    return json(res, 503, { error: 'We could not save your order right now. Please try again in a moment.' });
  }
}
