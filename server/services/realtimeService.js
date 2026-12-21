// ======================================================================
// Layanan Informasi Real-Time DestinaTaste
// - Cuaca terkini tiap destinasi (Open-Meteo, gratis tanpa API key)
// - Peringatan dini otomatis: hujan lebat / potensi banjir & genangan,
//   angin kencang, badai petir
// - Gempa bumi terkini dari BMKG (data resmi Indonesia)
// Data di-cache singkat di server agar cepat & hemat kuota API publik.
// ======================================================================

const WEATHER_TTL_MS = 10 * 60 * 1000; // 10 menit
const QUAKE_TTL_MS = 3 * 60 * 1000; // 3 menit
const FETCH_TIMEOUT_MS = 8000;

const weatherCache = new Map(); // key "lat,lon" -> { at, data }
let quakeCache = { at: 0, data: null };

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'DestinaTaste/1.0 (aplikasi wisata)' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function wmoToIndonesian(code, isDay = 1) {
  if (code === 0) return { label: isDay ? 'Cerah' : 'Cerah (Malam)', icon: isDay ? '☀️' : '🌙' };
  if (code === 1 || code === 2) return { label: 'Cerah Berawan', icon: isDay ? '🌤️' : '☁️' };
  if (code === 3) return { label: 'Berawan', icon: '☁️' };
  if (code === 45 || code === 48) return { label: 'Berkabut', icon: '🌫️' };
  if (code >= 51 && code <= 57) return { label: 'Gerimis', icon: '🌦️' };
  if (code === 61 || code === 80) return { label: 'Hujan Ringan', icon: '🌦️' };
  if (code === 63 || code === 81) return { label: 'Hujan Sedang', icon: '🌧️' };
  if (code === 65 || code === 82) return { label: 'Hujan Lebat', icon: '⛈️' };
  if (code === 66 || code === 67) return { label: 'Hujan', icon: '🌧️' };
  if (code >= 95) return { label: 'Hujan Petir', icon: '🌩️' };
  return { label: 'Berawan', icon: '⛅' };
}

/**
 * Peringatan otomatis berdasarkan ambang batas BMKG:
 * - Hujan lebat: 50–100 mm/hari, sangat lebat > 100 mm/hari, intensitas > 10 mm/jam
 * - Angin kencang: >= 40 km/jam
 */
export function buildWeatherAlerts(w) {
  const alerts = [];
  if (!w) return alerts;

  if (w.precipitationToday >= 100 || w.precipitation >= 20) {
    alerts.push({
      level: 'bahaya',
      icon: '🌊',
      title: 'Risiko Banjir Tinggi',
      message: `Curah hujan sangat lebat (${w.precipitationToday} mm hari ini). Waspadai banjir & genangan, pertimbangkan menunda kunjungan.`,
    });
  } else if (w.precipitationToday >= 50 || w.precipitation >= 10) {
    alerts.push({
      level: 'waspada',
      icon: '🌧️',
      title: 'Potensi Banjir / Genangan',
      message: `Hujan lebat terdeteksi (${w.precipitationToday} mm hari ini). Jalan menuju lokasi bisa tergenang.`,
    });
  } else if (w.rainChanceToday >= 70 && w.precipitationToday >= 10) {
    alerts.push({
      level: 'info',
      icon: '☔',
      title: 'Peluang Hujan Tinggi',
      message: `Peluang hujan ${w.rainChanceToday}% hari ini. Bawa payung / jas hujan.`,
    });
  }

  if (w.weatherCode >= 95) {
    alerts.push({
      level: 'waspada',
      icon: '🌩️',
      title: 'Hujan Disertai Petir',
      message: 'Hindari area terbuka, pantai, dan puncak bukit selama badai petir.',
    });
  }

  if (w.windGusts >= 60 || w.windSpeed >= 40) {
    alerts.push({
      level: 'waspada',
      icon: '💨',
      title: 'Angin Kencang',
      message: `Kecepatan angin ${Math.round(w.windSpeed)} km/jam (hembusan ${Math.round(w.windGusts)} km/jam). Hati-hati di pantai & dataran tinggi.`,
    });
  }

  return alerts;
}

function normalizeWeather(entry) {
  const c = entry?.current;
  if (!c) return null;
  const meta = wmoToIndonesian(c.weather_code, c.is_day);
  const w = {
    temperature: c.temperature_2m,
    apparentTemperature: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    windSpeed: c.wind_speed_10m,
    windGusts: c.wind_gusts_10m ?? 0,
    precipitation: c.precipitation ?? 0,
    weatherCode: c.weather_code,
    isDay: Boolean(c.is_day),
    precipitationToday: entry?.daily?.precipitation_sum?.[0] ?? 0,
    rainChanceToday: entry?.daily?.precipitation_probability_max?.[0] ?? 0,
    time: c.time,
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo',
    ...meta,
  };
  w.isBadWeather = w.weatherCode >= 61 || w.precipitation >= 2;
  w.alerts = buildWeatherAlerts(w);
  return w;
}

const coordKey = (lat, lon) => `${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`;

/**
 * Ambil cuaca untuk banyak koordinat sekaligus (1 request Open-Meteo, multi-lokasi).
 * @param {{lat:number, lon:number}[]} coords
 * @returns {Promise<Map<string, object>>} key -> cuaca
 */
export async function getWeatherForCoords(coords) {
  const now = Date.now();
  const result = new Map();
  const toFetch = [];

  for (const { lat, lon } of coords) {
    const key = coordKey(lat, lon);
    const cached = weatherCache.get(key);
    if (cached && now - cached.at < WEATHER_TTL_MS) result.set(key, cached.data);
    else if (!toFetch.find((c) => c.key === key)) toFetch.push({ key, lat, lon });
  }

  // Open-Meteo menerima banyak lokasi dipisah koma; batasi 50 per request
  for (let i = 0; i < toFetch.length; i += 50) {
    const batch = toFetch.slice(i, i + 50);
    const params = new URLSearchParams({
      latitude: batch.map((c) => Number(c.lat).toFixed(4)).join(','),
      longitude: batch.map((c) => Number(c.lon).toFixed(4)).join(','),
      current:
        'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,wind_speed_10m,wind_gusts_10m',
      daily: 'precipitation_sum,precipitation_probability_max',
      forecast_days: '1',
      timezone: 'Asia/Jakarta',
    });
    try {
      const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`);
      const list = Array.isArray(data) ? data : [data];
      batch.forEach((c, idx) => {
        const w = normalizeWeather(list[idx]);
        if (w) {
          weatherCache.set(c.key, { at: now, data: w });
          result.set(c.key, w);
        }
      });
    } catch (err) {
      console.warn('⚠️ Gagal mengambil cuaca Open-Meteo:', err.message);
      // pakai cache lama (jika ada) daripada kosong
      batch.forEach((c) => {
        const stale = weatherCache.get(c.key);
        if (stale) result.set(c.key, { ...stale.data, stale: true });
      });
    }
  }

  return result;
}

export async function getWeatherForDestinations(destinations) {
  const withCoords = destinations.filter(
    (d) => d.latitude != null && d.longitude != null && !Number.isNaN(Number(d.latitude))
  );
  const map = await getWeatherForCoords(
    withCoords.map((d) => ({ lat: Number(d.latitude), lon: Number(d.longitude) }))
  );
  const byId = {};
  for (const d of withCoords) {
    const w = map.get(coordKey(d.latitude, d.longitude));
    if (w) byId[d.id] = w;
  }
  return byId;
}

// ---------------------- GEMPA BMKG ----------------------
function parseBmkgQuake(g) {
  if (!g) return null;
  const [lat, lon] = String(g.Coordinates || '')
    .split(',')
    .map((v) => parseFloat(v));
  return {
    date: g.Tanggal,
    time: g.Jam,
    dateTime: g.DateTime,
    magnitude: parseFloat(g.Magnitude),
    depth: g.Kedalaman,
    region: g.Wilayah,
    potential: g.Potensi,
    felt: g.Dirasakan || '',
    latitude: Number.isFinite(lat) ? lat : null,
    longitude: Number.isFinite(lon) ? lon : null,
    shakemap: g.Shakemap ? `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` : null,
    source: 'BMKG',
  };
}

export async function getLatestEarthquake() {
  const now = Date.now();
  if (quakeCache.data && now - quakeCache.at < QUAKE_TTL_MS) return quakeCache.data;
  try {
    const data = await fetchJson('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json');
    const quake = parseBmkgQuake(data?.Infogempa?.gempa);
    quakeCache = { at: now, data: quake };
    return quake;
  } catch (err) {
    console.warn('⚠️ Gagal mengambil data gempa BMKG:', err.message);
    return quakeCache.data; // bisa null
  }
}

/** Jarak (km) dua titik koordinat - rumus Haversine */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Peringatan gempa untuk satu lokasi: M >= 4.5 dalam radius 200 km dan < 24 jam */
export function buildQuakeAlert(quake, lat, lon) {
  if (!quake || quake.latitude == null || lat == null || lon == null) return null;
  const km = distanceKm(Number(lat), Number(lon), quake.latitude, quake.longitude);
  const ageHours = quake.dateTime ? (Date.now() - new Date(quake.dateTime).getTime()) / 36e5 : 999;
  if (quake.magnitude >= 4.5 && km <= 200 && ageHours <= 24) {
    return {
      level: quake.magnitude >= 6 ? 'bahaya' : 'waspada',
      icon: '🌐',
      title: `Gempa M${quake.magnitude} (${Math.round(km)} km dari lokasi)`,
      message: `${quake.region}. ${quake.potential || ''}`.trim(),
    };
  }
  return null;
}
