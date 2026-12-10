// POST /api/book — the website's booking form. Stores the request for PestX Flow to collect.
const crypto = require('crypto');
const { PREFIX, store, cors, str } = require('./_lib');

const IMG = /^image\/(jpeg|png|webp)$/;
const MAX_PHOTOS = 4, MAX_PHOTO_B64 = 1_200_000, MAX_PER_HOUR = 40;

module.exports = async (req, res) => {
  cors(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  try {
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ ok: false, error: 'Send the booking as JSON' });
    // a field people never see: anything in it is a bot, which gets a polite yes and nothing stored
    if (str(b.company, 200)) return res.status(200).json({ ok: true });

    const booking = {
      service: str(b.service, 80), day: /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : '', dayLabel: str(b.dayLabel, 60),
      window: b.window === 'Afternoon' ? 'Afternoon' : 'Morning',
      street: str(b.street, 160), suburb: str(b.suburb, 80), postcode: /^\d{4}$/.test(b.postcode || '') ? b.postcode : '',
      property: str(b.property, 40), builtOn: str(b.builtOn, 40),
      name: str(b.name, 120), phone: str(b.phone, 40), email: str(b.email, 160).toLowerCase(), notes: str(b.notes, 2000),
      pets: !!b.pets, textOnTheWay: !!b.textOnTheWay, sentAt: str(b.sentAt, 40),
    };
    if (!booking.name || !(booking.phone || booking.email)) return res.status(400).json({ ok: false, error: 'A name and a phone number or email are needed' });
    if (booking.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(booking.email)) return res.status(400).json({ ok: false, error: 'That email does not look right' });
    if (!booking.service || !booking.suburb) return res.status(400).json({ ok: false, error: 'A service and a suburb are needed' });

    const photos = [];
    for (const p of Array.isArray(b.photos) ? b.photos.slice(0, MAX_PHOTOS) : []) {
      if (!p || !IMG.test(p.type || '') || typeof p.data !== 'string' || p.data.length > MAX_PHOTO_B64 || !/^[A-Za-z0-9+/=]+$/.test(p.data)) continue;
      photos.push({ name: str(p.name, 120) || 'photo.jpg', type: p.type, data: p.data });
    }

    const at = new Date(), stamp = at.toISOString();
    // a ceiling on how many requests one hour can hold, so a script cannot fill the inbox
    const hour = await store.list(PREFIX + stamp.slice(0, 13));
    if (hour.length >= MAX_PER_HOUR) return res.status(429).json({ ok: false, error: 'Too many requests right now. Please call us.' });

    const id = crypto.randomUUID();
    await store.put(`${PREFIX}${stamp.replace(/[:.]/g, '-')}_${id}.json`, JSON.stringify({ id, receivedAt: stamp, booking, photos }));
    return res.status(200).json({ ok: true, id });
  } catch (e) {
    console.error('book failed', e);
    return res.status(500).json({ ok: false, error: 'Could not save the request' });
  }
};
