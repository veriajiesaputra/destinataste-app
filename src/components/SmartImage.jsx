import { useState } from 'react';
import {
  getSharpImageUrl,
  getOriginalImageUrl,
  buildSrcSet,
  isGifUrl,
  PLACEHOLDER_IMAGE,
} from '../utils/media';

// Placeholder lokal: selalu tersedia, tidak bergantung pada server lain
const FALLBACK_IMAGE = PLACEHOLDER_IMAGE;

/**
 * Gambar tajam & responsif:
 * - srcSet + sizes => browser memuat resolusi yang cukup untuk layar retina/HP (tidak buram)
 * - semua foto dikirim dalam format WebP berkualitas tinggi (diproses server)
 * - GIF dibiarkan asli agar animasinya tetap bergerak (+ badge "GIF")
 * - efek skeleton halus saat memuat agar tidak terlihat pecah/kosong
 */
export default function SmartImage({
  src,
  alt = '',
  width = 1200,
  sizes = '100vw',
  className = '',
  wrapperClassName = '',
  priority = false,
  showGifBadge = false,
  fadeIn = true,
  motion = false, // efek gerak halus ala GIF (Ken Burns)
  style,
  ...rest
}) {
  const [loaded, setLoaded] = useState(false);
  // 0 = WebP tajam dari server, 1 = file asli, 2 = gambar cadangan
  const [stage, setStage] = useState(0);
  const failed = stage >= 2;

  const optimized = getSharpImageUrl(src, width);
  const original = getOriginalImageUrl(src);
  const finalSrc =
    (stage === 0 ? optimized : stage === 1 ? original : FALLBACK_IMAGE) || FALLBACK_IMAGE;
  const srcSet = stage === 0 ? buildSrcSet(src) : undefined;
  const gif = !failed && isGifUrl(finalSrc);

  return (
    <>
      {fadeIn && !loaded && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 bg-linear-to-r from-slate-200 via-slate-100 to-slate-200 animate-pulse ${wrapperClassName}`}
        />
      )}
      <img
        src={finalSrc}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (stage === 0 && optimized && optimized !== original) {
            setStage(1);
            return;
          }
          if (!failed) setStage(2);
          setLoaded(true);
        }}
        className={`${className} ${motion ? 'kenburns' : ''}`}
        style={{
          backfaceVisibility: 'hidden',
          ...(fadeIn
            ? { opacity: loaded ? 1 : 0, transition: 'opacity 0.5s ease, transform 0.3s ease' }
            : {}),
          ...style,
        }}
        {...rest}
      />
      {showGifBadge && gif && (
        <span className="absolute bottom-2 left-2 z-10 text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded-md bg-fuchsia-600 text-white shadow">
          GIF
        </span>
      )}
    </>
  );
}
