import { Link } from 'react-router-dom';
import { getOpenStatus } from '../utils/openHours';
import { getCombinedStatus } from '../utils/realtimeStatus';
import { getVisitStatusMeta } from '../services/api';
import { timeAgo } from '../hooks/useRealtime';

const LEVEL_STYLE = {
  bahaya: 'bg-rose-50 border-rose-200 text-rose-900',
  waspada: 'bg-amber-50 border-amber-200 text-amber-950',
  info: 'bg-sky-50 border-sky-200 text-sky-950',
};

export function LiveDot({ className = 'bg-emerald-500' }) {
  return (
    <span className="relative inline-flex w-2 h-2">
      <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${className}`}></span>
      <span className={`relative inline-flex rounded-full w-2 h-2 ${className}`}></span>
    </span>
  );
}

const TONE_BADGE = {
  rose: 'bg-rose-100 text-rose-800 border-rose-300',
  amber: 'bg-amber-100 text-amber-800 border-amber-300',
  slate: 'bg-slate-800/85 text-white border-slate-700',
  emerald: 'bg-emerald-100 text-emerald-800 border-emerald-300',
};

/** Badge status kiri-atas & cuaca kanan-bawah untuk foto di kartu destinasi */
export function CardRealtimeBadges({ item, realtime, now, statusPos = 'top-2 left-2', alertPos = 'bottom-2 left-2' }) {
  const status = getCombinedStatus(item, realtime, now);
  const weather = realtime?.weather;
  const topAlert = realtime?.alerts?.find((a) => a.level !== 'info' && !a.title.includes('Pengelola'));
  return (
    <>
      <span
        className={`absolute ${statusPos} text-[10px] font-bold px-2 py-0.5 rounded-full border shadow-xs z-10 max-w-[70%] truncate ${TONE_BADGE[status.tone]}`}
        title={status.detail}
      >
        {status.icon} {status.label}
      </span>
      {weather && (
        <span
          className="absolute bottom-2 right-2 z-10 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-slate-800 shadow-xs backdrop-blur-xs flex items-center gap-1"
          title={`${weather.label} • ${weather.source}`}
        >
          <span>{weather.icon}</span>
          {Math.round(weather.temperature)}°C
        </span>
      )}
      {topAlert && alertPos && (
        <span
          className={`absolute ${alertPos} z-10 max-w-[60%] truncate text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs ${
            topAlert.level === 'bahaya' ? 'bg-rose-600 text-white' : 'bg-amber-400 text-amber-950'
          }`}
          title={topAlert.message}
        >
          {topAlert.icon} {topAlert.title.split('(')[0].trim()}
        </span>
      )}
    </>
  );
}

/** Strip info real-time di Beranda: jumlah tempat buka, peringatan aktif, gempa BMKG */
export function RealtimeTicker({ destinations, overview, lastUpdated, now, refreshing, onRefresh }) {
  const rt = overview?.destinations || {};
  const openCount = destinations.filter((d) => {
    const s = getCombinedStatus(d, rt[d.id], now);
    return s.tone === 'emerald' || s.tone === 'amber';
  }).length;

  const alerts = destinations
    .flatMap((d) => (rt[d.id]?.alerts || []).filter((a) => a.level !== 'info').map((a) => ({ ...a, dest: d })))
    .sort((a, b) => (a.level === 'bahaya' ? -1 : 0) - (b.level === 'bahaya' ? -1 : 0))
    .slice(0, 6);

  // Cuaca rata-rata kota (ambil sampel destinasi pertama yang punya data)
  const sample = destinations.map((d) => rt[d.id]?.weather).filter(Boolean);
  const avgTemp = sample.length ? Math.round(sample.reduce((s, w) => s + w.temperature, 0) / sample.length) : null;
  const rainy = sample.filter((w) => w.isBadWeather).length;
  const quake = overview?.earthquake;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-2 w-full">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <LiveDot /> Info Real-Time Tegal
          </h2>
          <div className="flex items-center gap-2 text-[10px] text-slate-400">
            <span>
              {lastUpdated ? `Diperbarui ${timeAgo(lastUpdated, now)}` : 'Memuat data langsung...'} • otomatis tiap 2 menit
            </span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="px-2 py-0.5 rounded-full border border-slate-200 hover:border-emerald-500 hover:text-emerald-700 font-semibold cursor-pointer disabled:opacity-50"
            >
              {refreshing ? '⏳' : '🔄'} Segarkan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700">Buka Sekarang</span>
            <div className="text-xl font-black text-emerald-800">
              {openCount}
              <span className="text-xs font-semibold text-emerald-700/70"> / {destinations.length} tempat</span>
            </div>
          </div>
          <div className="rounded-xl bg-sky-50 border border-sky-100 p-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-sky-700">Cuaca Rata-rata</span>
            <div className="text-xl font-black text-sky-900">
              {avgTemp != null ? `${avgTemp}°C` : '—'}
              <span className="text-xs font-semibold text-sky-700/70">
                {' '}
                {sample.length ? (rainy ? `• ${rainy} lokasi hujan` : '• tidak ada hujan') : ''}
              </span>
            </div>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              alerts.length ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-100'
            }`}
          >
            <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700">Peringatan Aktif</span>
            <div className="text-xl font-black text-amber-900">
              {alerts.length}
              <span className="text-xs font-semibold text-amber-700/70"> {alerts.length ? 'perlu perhatian' : '• semua aman'}</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 min-w-0">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Gempa Terkini (BMKG)</span>
            {quake ? (
              <div className="text-xs text-slate-700 leading-snug">
                <span className="text-base font-black text-slate-900">M{quake.magnitude}</span>{' '}
                <span className="font-semibold">{quake.date} {quake.time}</span>
                <span className="block truncate text-[10px] text-slate-500" title={quake.region}>
                  {quake.region}
                </span>
              </div>
            ) : (
              <div className="text-xs text-slate-400">Belum tersedia</div>
            )}
          </div>
        </div>

        {alerts.length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {alerts.map((a, idx) => (
              <Link
                key={`${a.dest.id}-${idx}`}
                to={`/detail/${a.dest.id}`}
                className={`shrink-0 text-[11px] px-3 py-1.5 rounded-full border font-semibold hover:shadow-xs transition ${LEVEL_STYLE[a.level]}`}
                title={a.message}
              >
                {a.icon} {a.dest.title}: {a.title.split('(')[0].trim()}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Panel real-time lengkap di halaman Detail */
export function RealtimeDetailPanel({ item, realtime, earthquake, lastUpdated, now, refreshing, onRefresh, error }) {
  const statusMeta = getVisitStatusMeta(realtime?.visitStatus || item.visitStatus || item.visit_status);
  const note = realtime?.conditionNote ?? item.conditionNote ?? item.condition_note;
  const updatedAt = realtime?.conditionUpdatedAt || item.conditionUpdatedAt || item.condition_updated_at;
  const hours = getOpenStatus(item.openHours || item.open_hours, now);
  const weather = realtime?.weather;
  const alerts = (realtime?.alerts || []).filter((a) => !a.title.includes('Pengelola'));

  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <LiveDot /> Informasi Real-Time
        </h2>
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span>
            {error && !lastUpdated
              ? 'Gagal memuat data langsung'
              : lastUpdated
              ? `Diperbarui ${timeAgo(lastUpdated, now)} • otomatis tiap 1 menit`
              : 'Memuat data langsung...'}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="px-2 py-0.5 rounded-full border border-slate-200 hover:border-emerald-500 hover:text-emerald-700 font-semibold cursor-pointer disabled:opacity-50"
          >
            {refreshing ? '⏳' : '🔄'} Segarkan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. STATUS BUKA / TUTUP BERDASARKAN JAM & WAKTU WIB SAAT INI */}
        <div
          className={`p-4 rounded-2xl border ${
            hours.known && !hours.isOpen ? 'bg-slate-50 border-slate-200' : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Jam Operasional</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xl">{hours.known ? (hours.isOpen ? '🟢' : '🔴') : '🕒'}</span>
            <div>
              <span className="text-sm font-extrabold text-slate-900 block">{hours.label}</span>
              <span className="text-[11px] text-slate-600">{hours.detail}</span>
            </div>
          </div>
          <span className="text-[10px] text-slate-400 block mt-1.5">
            Sekarang{' '}
            {now.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB
          </span>
        </div>

        {/* 2. STATUS KONDISI LAPANGAN DARI PENGELOLA/ADMIN */}
        <div className={`p-4 rounded-2xl border ${statusMeta.bannerClass}`}>
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-70">Kondisi Lapangan</span>
          <div className="flex items-start gap-2 mt-1">
            <span className="text-xl leading-none">{statusMeta.icon}</span>
            <div>
              <span className="text-sm font-extrabold block">{statusMeta.label}</span>
              <span className="text-[11px] opacity-90">{note || statusMeta.description}</span>
            </div>
          </div>
          {updatedAt && (
            <span className="text-[10px] opacity-70 block mt-1.5">
              Dilaporkan pengelola {timeAgo(updatedAt, now)}
            </span>
          )}
        </div>

        {/* 3. CUACA LANGSUNG DI LOKASI */}
        <div className="p-4 rounded-2xl border bg-sky-50 border-sky-200 text-sky-950">
          <span className="text-[10px] uppercase font-bold tracking-wider text-sky-700">Cuaca di Lokasi</span>
          {weather ? (
            <>
              <div className="flex items-center justify-between mt-1">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{weather.icon}</span>
                  <div>
                    <span className="text-sm font-extrabold block">{weather.label}</span>
                    <span className="text-[11px]">Terasa {Math.round(weather.apparentTemperature ?? weather.temperature)}°C</span>
                  </div>
                </div>
                <span className="text-2xl font-black">{Math.round(weather.temperature)}°C</span>
              </div>
              <div className="text-[10px] text-sky-800/80 mt-1.5 flex flex-wrap gap-x-2">
                <span>💧 {weather.humidity}%</span>
                <span>💨 {Math.round(weather.windSpeed)} km/j</span>
                <span>☔ Peluang hujan {weather.rainChanceToday ?? 0}%</span>
                <span>🌧️ {weather.precipitationToday ?? 0} mm hari ini</span>
              </div>
            </>
          ) : (
            <p className="text-[11px] text-sky-800/70 mt-1">
              {item.latitude ? 'Memuat cuaca terkini...' : 'Koordinat lokasi belum diatur admin.'}
            </p>
          )}
        </div>
      </div>

      {/* PERINGATAN DINI OTOMATIS (banjir, petir, angin kencang, gempa) */}
      {alerts.length > 0 ? (
        <div className="space-y-2">
          {alerts.map((a, idx) => (
            <div key={idx} className={`p-3 rounded-2xl border flex items-start gap-2.5 ${LEVEL_STYLE[a.level]}`}>
              <span className="text-lg leading-none">{a.icon}</span>
              <div>
                <span className="text-xs font-extrabold block">
                  {a.level === 'bahaya' ? 'BAHAYA: ' : 'PERINGATAN: '}
                  {a.title}
                </span>
                <span className="text-[11px] opacity-90">{a.message}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        weather && (
          <div className="p-3 rounded-2xl border bg-emerald-50/60 border-emerald-100 text-emerald-900 text-[11px] flex items-center gap-2">
            <span>🛡️</span> Tidak ada peringatan banjir, cuaca ekstrem, atau gempa di sekitar lokasi saat ini.
          </div>
        )
      )}

      {earthquake && (
        <p className="text-[10px] text-slate-400">
          Gempa terkini BMKG: M{earthquake.magnitude} • {earthquake.date} {earthquake.time} • {earthquake.region}
          {realtime?.quakeDistanceKm != null && ` • ±${realtime.quakeDistanceKm} km dari lokasi ini`}. Sumber data: BMKG &amp;
          Open-Meteo.
        </p>
      )}
    </div>
  );
}
