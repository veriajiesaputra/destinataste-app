import { resolveImageUrl } from '../services/api';

// ======================================================================
// Utilitas media: membuat foto tetap tajam (tidak "buriq") saat online,
// mendukung GIF bergerak, dan video (YouTube / MP4 / WebM).
// ======================================================================

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

// Sumber yang diubah ke WebP oleh server (/api/media/img)
const WEBP_PROXY_HOSTS = new Set([
  'commons.wikimedia.org',
  'upload.wikimedia.org',
  'i.ytimg.com',
  'img.youtube.com',
  'images.unsplash.com',
]);

// Lebar maksimum sumber asli, supaya srcSet tidak meminta ukuran yang tidak ada
const MAX_SOURCE_WIDTH = { 'i.ytimg.com': 1280, 'img.youtube.com': 1280 };

export function isGifUrl(url = '') {
  return /\.gif($|\?)/i.test(String(url)) || String(url).startsWith('data:image/gif');
}

function parseUrl(url) {
  try {
    return new URL(url, window.location.origin);
  } catch {
    return null;
  }
}

function isUploadedImage(u) {
  return /\/uploads\/img-[\w.-]+$/.test(u.pathname);
}

function canUseWebpProxy(url) {
  if (!url || isGifUrl(url) || /^(data|blob):/.test(url) || /\.svg($|\?)/i.test(url)) return false;
  const u = parseUrl(url);
  if (!u) return false;
  return WEBP_PROXY_HOSTS.has(u.hostname) || isUploadedImage(u);
}

function maxWidthFor(url) {
  const u = parseUrl(url);
  return (u && MAX_SOURCE_WIDTH[u.hostname]) || Infinity;
}

/**
 * URL gambar versi WebP dengan lebar pas layar (diproses server, kualitas tinggi).
 * GIF, SVG, data:/blob: dan sumber lain dikirim apa adanya.
 */
export function getSharpImageUrl(url, width = 1200) {
  const resolved = resolveImageUrl(url);
  if (!canUseWebpProxy(resolved)) return resolved;
  const w = Math.round(Math.min(width, maxWidthFor(resolved)));
  return `${API_BASE_URL}/media/img?w=${w}&src=${encodeURIComponent(resolved)}`;
}

/** URL asli tanpa proxy WebP (cadangan bila proxy gagal). */
export function getOriginalImageUrl(url) {
  return resolveImageUrl(url);
}

export const PLACEHOLDER_IMAGE = '/placeholder-destinasi.svg';

/**
 * onError untuk <img> biasa: WebP proxy gagal -> file asli -> placeholder.
 * Dipakai di tempat yang tidak memakai <SmartImage>.
 */
export function imageFallbackOnError(url) {
  return (e) => {
    const img = e.currentTarget;
    const step = img.dataset.fallback || '0';
    const original = getOriginalImageUrl(url);
    img.removeAttribute('srcset');
    if (step === '0' && original && img.src !== new URL(original, window.location.href).href) {
      img.dataset.fallback = '1';
      img.src = original;
    } else if (step !== '2') {
      img.dataset.fallback = '2';
      img.src = PLACEHOLDER_IMAGE;
    }
  };
}

/**
 * srcSet WebP otomatis supaya browser memilih resolusi terbaik sesuai layar & DPR (retina/HP).
 */
export function buildSrcSet(url, widths = [480, 800, 1280, 1600, 2400]) {
  const resolved = resolveImageUrl(url);
  if (!canUseWebpProxy(resolved)) return undefined;
  const max = maxWidthFor(resolved);
  const list = [...new Set(widths.map((w) => Math.min(w, max)))];
  return list.map((w) => `${getSharpImageUrl(resolved, w)} ${w}w`).join(', ');
}

export function isVideoFileUrl(url = '') {
  return /\.(mp4|webm|ogg|mov|m4v)($|\?)/i.test(String(url));
}

/**
 * Ubah link video jadi info pemutar.
 * - YouTube (watch, youtu.be, shorts, embed) -> iframe embed HD
 * - Berkas MP4/WebM (unggahan atau link langsung) -> <video>
 */
export function parseVideoUrl(rawUrl) {
  if (!rawUrl || !String(rawUrl).trim()) return null;
  const url = resolveImageUrl(String(rawUrl).trim());

  try {
    const u = new URL(url, window.location.origin);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let ytId = null;
    if (host === 'youtu.be') ytId = u.pathname.slice(1).split('/')[0];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') ytId = u.searchParams.get('v');
      else if (/^\/(shorts|embed|live)\//.test(u.pathname)) ytId = u.pathname.split('/')[2];
    }
    if (ytId && /^[\w-]{6,}$/.test(ytId)) {
      return {
        type: 'youtube',
        id: ytId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&playsinline=1&vq=hd1080`,
        thumbnail: `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`,
      };
    }
  } catch {
    // abaikan URL tidak valid
  }

  if (isVideoFileUrl(url) || url.includes('/uploads/vid-')) {
    return { type: 'file', src: url };
  }
  return null;
}
