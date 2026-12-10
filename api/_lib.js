// Shared by the booking endpoints. Bookings are kept in a private Vercel Blob store, one JSON file each, named so
// that they sort by the time they arrived. Nothing here is readable without the inbox key.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PREFIX = 'bookings/';
const KEEP_DAYS = 180;

// PESTX_STORE_DIR swaps the blob store for a folder on disk. It is only for running the endpoints on a laptop.
const DIR = process.env.PESTX_STORE_DIR;
const sdk = () => require('@vercel/blob');
const store = DIR ? {
  async put(key, text) { const f = path.join(DIR, key); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); },
  async list(prefix) {
    const d = path.join(DIR, PREFIX); if (!fs.existsSync(d)) return [];
    return fs.readdirSync(d).map((n) => ({ key: PREFIX + n, size: fs.statSync(path.join(d, n)).size })).filter((b) => b.key.startsWith(prefix));
  },
  async get(key) { const f = path.join(DIR, key); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; },
} : {
  async put(key, text) { await sdk().put(key, text, { access: 'private', contentType: 'application/json', addRandomSuffix: false, ttlDays: KEEP_DAYS }); },
  async list(prefix) {
    const out = []; let cursor;
    do { const r = await sdk().list({ prefix, cursor, limit: 1000 }); for (const b of r.blobs) out.push({ key: b.pathname, size: b.size }); cursor = r.hasMore ? r.cursor : null; } while (cursor && out.length < 5000);
    return out;
  },
  async get(key) { const r = await sdk().get(key, { access: 'private' }); if (!r || r.statusCode !== 200 || !r.stream) return null; return new Response(r.stream).text(); },
};

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
// The inbox key is compared by digest in constant time.
function authed(req) {
  const want = process.env.INBOX_KEY; if (!want) return null;
  const got = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  return !!got && crypto.timingSafeEqual(sha(got[1].trim()), sha(want));
}
function cors(res, methods) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('Cache-Control', 'no-store');
}
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '');

module.exports = { PREFIX, store, authed, cors, str };
