import express from 'express';
import sharp from 'sharp';
import crypto from 'crypto';
import { Buffer } from 'buffer';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../config/db.js';

// ======================================================================
// Proxy gambar -> WebP
// GET /api/media/img?src=<url>&w=<lebar>
// Gambar (Wikimedia Commons, YouTube, Unsplash, unggahan sendiri) diubah ke
// format WebP berkualitas tinggi dengan lebar pas layar, lalu di-cache di disk.
// ======================================================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(__dirname, '..', '.cache', 'img');

const ALLOWED_HOSTS = new Set([
  'commons.wikimedia.org',
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'i.ytimg.com',
  'img.youtube.com',
  'images.unsplash.com',
]);
const ALLOWED_WIDTHS = [320, 480, 640, 800, 1024, 1280, 1600, 1920, 2400];
const WEBP_QUALITY = 88;
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const inflight = new Map();

// Kebijakan Wikimedia: User-Agent harus jelas & menyertakan cara menghubungi
const USER_AGENT = 'DestinaTasteImageProxy/1.0 (https://destinataste-app.vercel.app) node-fetch';
const TIME_BUDGET_MS = 8000; // lebih dari ini -> browser diarahkan ke file asli
const NEGATIVE_TTL_MS = 10 * 60 * 1000; // sumber gagal diingat 10 menit
const failedUntil = new Map();

// Wikimedia membatasi permintaan (HTTP 429). Maksimal 2 unduhan sekaligus, sisanya antre.
const WIKIMEDIA_HOSTS = new Set(['commons.wikimedia.org', 'upload.wikimedia.org', 'thumb.wikimedia.org']);
const WIKIMEDIA_MAX_INFLIGHT = 2;
let wikimediaActive = 0;
const wikimediaQueue = [];

async function withWikimediaSlot(task) {
  if (wikimediaActive >= WIKIMEDIA_MAX_INFLIGHT) {
    await new Promise((resolve) => wikimediaQueue.push(resolve));
  }
  wikimediaActive++;
  try {
    return await task();
  } finally {
    wikimediaActive--;
    const next = wikimediaQueue.shift();
    if (next) next();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fetchSource(url) {
  return fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
}

// 429/503 dari Wikimedia: coba lagi maks. 2x (Retry-After, maks. 5 dtk; jika tidak ada: 1 dtk lalu 2 dtk)
async function fetchWikimedia(url) {
  return withWikimediaSlot(async () => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetchSource(url);
      if ((res.status !== 429 && res.status !== 503) || attempt >= 2) return res;
      const retryAfter = parseFloat(res.headers.get('retry-after'));
      const wait = Number.isFinite(retryAfter) ? Math.min(retryAfter * 1000, 5000) : 1000 * (attempt + 1);
      await res.body?.cancel().catch(() => {});
      await sleep(wait);
    }
  });
}

function pickWidth(raw) {
  const w = parseInt(raw, 10);
  if (!Number.isFinite(w) || w <= 0) return 1280;
  return ALLOWED_WIDTHS.find((x) => x >= w) || ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1];
}

function uploadFilenameFrom(src) {
  const m = String(src).match(/\/uploads\/([\w.-]+)$/);
  return m ? m[1] : null;
}

async function loadSource(src) {
  const uploadName = uploadFilenameFrom(src);
  if (uploadName && (src.startsWith('/') || src.includes('/uploads/'))) {
    const [rows] = await pool.query(
      'SELECT `mimetype`, `data` FROM `uploaded_images` WHERE `filename` = ? LIMIT 1',
      [uploadName]
    );
    if (rows.length) return { buffer: rows[0].data, type: rows[0].mimetype || '' };
    if (src.startsWith('/')) throw Object.assign(new Error('Gambar tidak ditemukan'), { status: 404 });
  }

  let url;
  try {
    url = new URL(src);
  } catch {
    throw Object.assign(new Error('URL gambar tidak valid'), { status: 400 });
  }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) {
    throw Object.assign(new Error('Sumber gambar tidak diizinkan'), { status: 400 });
  }

  // Ambil versi sumber terbesar yang masuk akal agar hasil WebP tetap tajam
  if (url.hostname === 'commons.wikimedia.org') url.searchParams.set('width', '2400');
  if (url.hostname === 'images.unsplash.com') {
    url.searchParams.set('w', '2400');
    url.searchParams.set('q', '92');
    url.searchParams.delete('auto');
    url.searchParams.set('fm', 'jpg');
  }

  const res = WIKIMEDIA_HOSTS.has(url.hostname) ? await fetchWikimedia(url) : await fetchSource(url);
  if (!res.ok) throw Object.assign(new Error(`Sumber gambar gagal dimuat (${res.status})`), { status: 502 });
  const finalHost = new URL(res.url).hostname;
  if (!ALLOWED_HOSTS.has(finalHost)) throw Object.assign(new Error('Redirect tidak diizinkan'), { status: 400 });
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_SOURCE_BYTES) throw Object.assign(new Error('Gambar terlalu besar'), { status: 413 });
  return { buffer: buf, type: res.headers.get('content-type') || '' };
}

async function renderWebp(src, width) {
  const { buffer, type } = await loadSource(src);
  // GIF & SVG dikirim apa adanya agar animasi / vektor tidak rusak
  if (/gif|svg/i.test(type)) return { buffer, type };
  const out = await sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, smartSubsample: true, effort: 4 })
    .toBuffer();
  return { buffer: out, type: 'image/webp' };
}

// ---------- Placeholder "Foto tidak tersedia" (dibuat sekali, disimpan di memori) ----------
const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient></defs>
  <rect width="1200" height="800" fill="url(#g)"/>
  <g transform="translate(540 300)" fill="none" stroke="#94a3b8" stroke-width="8" stroke-linejoin="round">
    <rect x="0" y="0" width="120" height="96" rx="12"/>
    <circle cx="36" cy="32" r="11"/><path d="M8 84 L46 50 L72 72 L90 58 L114 84"/>
  </g>
  <text x="600" y="460" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif"
    font-size="40" font-weight="600" fill="#64748b">Foto tidak tersedia</text>
</svg>`;
let placeholderBase = null;
const placeholderByWidth = new Map();

async function getPlaceholder(width) {
  if (placeholderByWidth.has(width)) return placeholderByWidth.get(width);
  if (!placeholderBase) placeholderBase = await sharp(Buffer.from(PLACEHOLDER_SVG)).png().toBuffer();
  const buf = await sharp(placeholderBase).resize({ width: Math.min(width, 1200) }).webp({ quality: 80 }).toBuffer();
  placeholderByWidth.set(width, buf);
  return buf;
}

/** 'upload' = berkas /uploads/..., 'remote' = URL https dari host yang diizinkan, 'invalid' = lainnya */
function classifySource(src) {
  if (uploadFilenameFrom(src)) return 'upload';
  try {
    const u = new URL(src);
    return u.protocol === 'https:' && ALLOWED_HOSTS.has(u.hostname) ? 'remote' : 'invalid';
  } catch {
    return 'invalid';
  }
}

const router = express.Router();

router.get('/img', async (req, res) => {
  const src = String(req.query.src || '').trim();
  const width = pickWidth(req.query.w);
  const kind = classifySource(src);
  const key = crypto.createHash('sha1').update(`${src}|${width}|q${WEBP_QUALITY}`).digest('hex');
  const file = path.join(CACHE_DIR, `${key}.bin`);
  const meta = path.join(CACHE_DIR, `${key}.type`);

  const send = ({ buffer, type }) => {
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Length', buffer.length);
    res.end(buffer);
  };

  // Jangan pernah membalas permintaan gambar dengan JSON (memicu ERR_BLOCKED_BY_ORB di browser)
  const fallback = async () => {
    if (res.headersSent) return;
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (kind === 'remote') return res.redirect(302, src);
    try {
      const buf = await getPlaceholder(width);
      res.status(200).type('image/webp').setHeader('Content-Length', buf.length);
      return res.end(buf);
    } catch (e) {
      console.error('Placeholder gagal dibuat:', e.message);
      return res.status(204).end();
    }
  };

  if (kind === 'invalid') return fallback();

  try {
    const [buffer, type] = await Promise.all([fs.readFile(file), fs.readFile(meta, 'utf8')]);
    return send({ buffer, type });
  } catch {
    // belum ada di cache
  }

  if ((failedUntil.get(key) || 0) > Date.now()) return fallback();

  if (!inflight.has(key)) {
    inflight.set(
      key,
      renderWebp(src, width)
        .then(async (result) => {
          await fs.mkdir(CACHE_DIR, { recursive: true });
          await fs.writeFile(file, result.buffer);
          await fs.writeFile(meta, result.type);
          failedUntil.delete(key);
          return result;
        })
        .catch((err) => {
          failedUntil.set(key, Date.now() + NEGATIVE_TTL_MS);
          console.error('Media proxy gagal:', src, err.message);
          return null;
        })
        .finally(() => inflight.delete(key))
    );
  }

  // Untuk sumber luar: tunggu maks. ~8 dtk, lalu arahkan ke file asli.
  // Proses di latar belakang tetap jalan dan mengisi cache untuk permintaan berikutnya.
  const job = inflight.get(key);
  const result =
    kind === 'remote'
      ? await Promise.race([job, new Promise((r) => setTimeout(() => r('timeout'), TIME_BUDGET_MS))])
      : await job;

  if (result && result !== 'timeout') return send(result);
  return fallback();
});

export default router;
