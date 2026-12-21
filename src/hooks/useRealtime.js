import { useEffect, useState, useCallback } from 'react';
import { fetchRealtimeOverview, fetchRealtimeDestination } from '../services/api';

/** Jam berdetak: memicu render ulang berkala agar status Buka/Tutup & "x menit lalu" selalu terkini. */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function usePolling(fetchFn, key, intervalMs) {
  const [state, setState] = useState({ data: null, error: null, lastUpdated: null });
  const [refreshing, setRefreshing] = useState(false);
  const [manualTick, setManualTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        const res = await fetchFn(key);
        if (!cancelled) setState({ data: res, error: null, lastUpdated: new Date() });
      } catch (err) {
        if (!cancelled) setState((prev) => ({ ...prev, error: err.message || 'Gagal memuat info real-time' }));
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    };

    run();
    const timer = setInterval(() => {
      // Hemat kuota: jangan polling saat tab tidak terlihat
      if (document.visibilityState === 'visible') run();
    }, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchFn, key, intervalMs, manualTick]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setManualTick((t) => t + 1);
  }, []);

  return { ...state, refreshing, refresh };
}

/** Info real-time semua destinasi (Beranda & Katalog). Default diperbarui tiap 2 menit. */
export function useRealtimeOverview(intervalMs = 120000) {
  return usePolling(fetchRealtimeOverview, 'all', intervalMs);
}

/** Info real-time satu destinasi (halaman Detail). Default diperbarui tiap 60 detik. */
export function useRealtimeDestination(id, intervalMs = 60000) {
  return usePolling(fetchRealtimeDestination, id, intervalMs);
}

export function timeAgo(date, now = new Date()) {
  if (!date) return '';
  const diff = Math.max(0, Math.round((now - new Date(date)) / 1000));
  if (diff < 45) return 'baru saja';
  if (diff < 3600) return `${Math.round(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.round(diff / 3600)} jam lalu`;
  return `${Math.round(diff / 86400)} hari lalu`;
}
