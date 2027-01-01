const store = globalThis.__pixelPlayOrders || (globalThis.__pixelPlayOrders = new Map());
export default async function handler(req, res) {
  const url = new URL(req.url, 'https://pixelplay.local');
  if (req.method === 'GET') {
    const order = url.searchParams.get('order');
    res.status(200).json(store.get(order) || { order, status: 'pending', paid: false });
    return;
  }
  if (req.method === 'POST') {
    let body = {};
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch (e) { body = {}; }
    const order = body.order || body.reference || body.order_id;
    if (!order) { res.status(400).json({ error: 'order is required' }); return; }
    const paid = body.status === 'paid' || body.status === 'completed' || body.paid === true;
    store.set(order, { order, status: paid ? 'paid' : 'pending', paid, provider: 'payoneer', updatedAt: new Date().toISOString() });
    res.status(200).json({ ok: true });
    return;
  }
  res.status(405).json({ error: 'method not allowed' });
}
