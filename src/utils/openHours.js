// ======================================================================
// Status BUKA / TUTUP real-time berdasarkan jam operasional & waktu WIB
// Contoh format yang didukung:
//   "24 Jam", "Buka 24 Jam Nonstop"
//   "06.00 - 18.00 WIB", "08:30 - 15:30 WIB (Selasa - Minggu)"
//   "16.00 - 02.00 WIB" (lewat tengah malam)
// ======================================================================

const DAY_NAMES = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

function normalizeDay(name) {
  return String(name).toLowerCase().replace(/[^a-z]/g, '').replace("jum'at", 'jumat');
}

/** Waktu saat ini di zona Asia/Jakarta (WIB), apa pun zona waktu perangkat pengguna. */
export function getJakartaNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    day: weekdayMap[get('weekday')] ?? date.getDay(),
    minutes: parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10),
  };
}

function toMinutes(h, m) {
  return parseInt(h, 10) * 60 + parseInt(m || '0', 10);
}

function fmt(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
}

function parseDayRange(text) {
  // "(Selasa - Minggu)" atau "Senin-Jumat"
  const m = String(text)
    .toLowerCase()
    .match(/(minggu|senin|selasa|rabu|kamis|jum'?at|sabtu)\s*[-–s/d]+\s*(minggu|senin|selasa|rabu|kamis|jum'?at|sabtu)/);
  if (!m) return null;
  const start = DAY_NAMES.indexOf(normalizeDay(m[1]));
  const end = DAY_NAMES.indexOf(normalizeDay(m[2]));
  if (start < 0 || end < 0) return null;
  const days = [];
  for (let d = start; ; d = (d + 1) % 7) {
    days.push(d);
    if (d === end || days.length > 7) break;
  }
  return days;
}

/**
 * @returns {{ known: boolean, isOpen: boolean, label: string, detail: string }}
 */
export function getOpenStatus(openHours, date = new Date()) {
  const text = String(openHours || '').trim();
  if (!text) return { known: false, isOpen: false, label: 'Jam tidak tersedia', detail: '' };

  if (/24\s*jam/i.test(text)) {
    return { known: true, isOpen: true, label: 'Buka 24 Jam', detail: 'Buka sepanjang hari' };
  }

  const range = text.match(/(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})/);
  if (!range) return { known: false, isOpen: false, label: 'Cek jam operasional', detail: text };

  const open = toMinutes(range[1], range[2]);
  const close = toMinutes(range[3], range[4]);
  const { day, minutes } = getJakartaNow(date);
  const days = parseDayRange(text);

  const overnight = close <= open;
  // Untuk jam lewat tengah malam, setelah 00.00 masih dihitung hari sebelumnya
  const effectiveDay = overnight && minutes < close ? (day + 6) % 7 : day;
  const dayAllowed = !days || days.includes(effectiveDay);
  const inRange = overnight ? minutes >= open || minutes < close : minutes >= open && minutes < close;

  if (dayAllowed && inRange) {
    const minsToClose = overnight && minutes >= open ? close + 1440 - minutes : close - minutes;
    return {
      known: true,
      isOpen: true,
      label: minsToClose <= 60 ? `Segera tutup (${fmt(close)})` : 'Sedang Buka',
      detail: `Tutup pukul ${fmt(close)} WIB`,
    };
  }

  // Cari kapan buka berikutnya
  let nextLabel = `Buka pukul ${fmt(open)} WIB`;
  if (days) {
    const todayOk = days.includes(day) && minutes < open;
    if (!todayOk) {
      for (let i = 1; i <= 7; i++) {
        const d = (day + i) % 7;
        if (days.includes(d)) {
          const dayName = DAY_NAMES[d][0].toUpperCase() + DAY_NAMES[d].slice(1);
          nextLabel = i === 1 ? `Buka besok ${fmt(open)} WIB` : `Buka ${dayName} ${fmt(open)} WIB`;
          break;
        }
      }
    }
  } else if (minutes >= close && !overnight) {
    nextLabel = `Buka besok ${fmt(open)} WIB`;
  }

  return {
    known: true,
    isOpen: false,
    label: dayAllowed ? 'Sedang Tutup' : 'Tutup Hari Ini',
    detail: nextLabel,
  };
}
