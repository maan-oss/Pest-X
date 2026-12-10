// GET /api/inbox — PestX Flow collects new bookings here. Needs the inbox key as a Bearer token.
//   ?ping=1        answers whether the key is right and how many bookings are waiting after ?after=
//   ?after=<key>   returns bookings that arrived after that one, oldest first, a few megabytes at a time
const { PREFIX, store, authed, cors } = require('./_lib');

const MAX_BYTES = 3_000_000, MAX_COUNT = 20;

module.exports = async (req, res) => {
  cors(res, 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'GET only' });
  const ok = authed(req);
  if (ok === null) return res.status(503).json({ ok: false, error: 'The inbox key is not set on the website yet' });
  if (!ok) return res.status(401).json({ ok: false, error: 'Wrong inbox key' });
  try {
    const q = req.query || {}, after = typeof q.after === 'string' && q.after.startsWith(PREFIX) ? q.after : '';
    const all = (await store.list(PREFIX)).filter((b) => b.key.endsWith('.json') && b.key > after).sort((a, b) => (a.key < b.key ? -1 : 1));
    if (q.ping) return res.status(200).json({ ok: true, waiting: all.length });
    const bookings = []; let bytes = 0, i = 0;
    for (; i < all.length && bookings.length < MAX_COUNT; i++) {
      if (bookings.length && bytes + all[i].size > MAX_BYTES) break;
      const text = await store.get(all[i].key); if (!text) continue;
      try { bookings.push({ key: all[i].key, ...JSON.parse(text) }); bytes += all[i].size; } catch {}
    }
    return res.status(200).json({ ok: true, bookings, more: i < all.length });
  } catch (e) {
    console.error('inbox failed', e);
    return res.status(500).json({ ok: false, error: 'Could not read the inbox' });
  }
};
