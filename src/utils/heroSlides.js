// ======================================================================
// Slide banner (Beranda & AI Planner): destinasi Wisata & Kuliner terpopuler
// secara selang-seling, memakai foto terbaru (galeri "featured") bila ada.
// ======================================================================

function parseGallery(g) {
  if (Array.isArray(g)) return g;
  if (typeof g === 'string' && g.trim()) {
    try {
      const parsed = JSON.parse(g);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Ganti `image` dengan item galeri pertama yang ditandai featured (salinan, data asli tidak diubah). */
export function withLatestPhoto(d) {
  const featured = parseGallery(d.gallery).find((item) => item && item.featured && item.url);
  return featured ? { ...d, image: featured.url } : d;
}

const scoreFn = (d) =>
  (parseFloat(d.rating) || 0) * 1000 + (parseInt(d.reviews_count || d.reviewsCount, 10) || 0);

/** Wisata -> Kuliner -> Wisata ... (maks. `max`), atau `fallback` jika data kosong. */
export function buildHeroSlides(destinations, fallback, max = 8) {
  const list = (destinations || []).map(withLatestPhoto);
  const wisataList = list.filter((d) => d.type === 'Wisata' && d.image).sort((a, b) => scoreFn(b) - scoreFn(a));
  const kulinerList = list.filter((d) => d.type === 'Kuliner' && d.image).sort((a, b) => scoreFn(b) - scoreFn(a));

  const interleaved = [];
  const maxItems = Math.max(wisataList.length, kulinerList.length);
  for (let i = 0; i < maxItems && interleaved.length < max; i++) {
    if (wisataList[i]) interleaved.push(wisataList[i]);
    if (kulinerList[i] && interleaved.length < max) interleaved.push(kulinerList[i]);
  }
  return interleaved.length > 0 ? interleaved : fallback;
}
