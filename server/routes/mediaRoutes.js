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

  const res = await fetch(url, {
    headers: { 'User-Agent': 'DestinaTaste/1.0 (image optimizer)' },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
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

const router = express.Router();

router.get('/img', async (req, res) => {
  const src = String(req.query.src || '').trim();
  if (!src) return res.status(400).json({ success: false, message: 'Parameter src wajib diisi' });
  const width = pickWidth(req.query.w);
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

  try {
    const [buffer, type] = await Promise.all([fs.readFile(file), fs.readFile(meta, 'utf8')]);
    return send({ buffer, type });
  } catch {
    // belum ada di cache
  }

  try {
    if (!inflight.has(key)) {
      inflight.set(
        key,
        renderWebp(src, width)
          .then(async (result) => {
            await fs.mkdir(CACHE_DIR, { recursive: true });
            await fs.writeFile(file, result.buffer);
            await fs.writeFile(meta, result.type);
            return result;
          })
          .finally(() => inflight.delete(key))
      );
    }
    return send(await inflight.get(key));
  } catch (err) {
    console.error('Media proxy gagal:', src, err.message);
    return res.status(err.status || 500).json({ success: false, message: err.message });
  }
});

export default router;
