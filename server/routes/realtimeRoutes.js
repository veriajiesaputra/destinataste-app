import { Router } from 'express';
import pool from '../config/db.js';
import {
  getWeatherForDestinations,
  getLatestEarthquake,
  buildQuakeAlert,
  distanceKm,
} from '../services/realtimeService.js';

const router = Router();

const LEVEL_ORDER = { bahaya: 3, waspada: 2, info: 1 };

function adminStatusAlert(row) {
  if (row.visit_status === 'tutup') {
    return {
      level: 'bahaya',
      icon: '🚫',
      title: 'Ditutup Sementara oleh Pengelola',
      message: row.condition_note || 'Lokasi sedang tidak menerima pengunjung.',
    };
  }
  if (row.visit_status === 'waspada') {
    return {
      level: 'waspada',
      icon: '⚠️',
      title: 'Peringatan dari Pengelola',
      message: row.condition_note || 'Kunjungi dengan kewaspadaan ekstra.',
    };
  }
  return null;
}

function buildDestinationRealtime(row, weather, quake) {
  const alerts = [];
  const adminAlert = adminStatusAlert(row);
  if (adminAlert) alerts.push(adminAlert);
  if (weather?.alerts) alerts.push(...weather.alerts);
  const quakeAlert = buildQuakeAlert(quake, row.latitude, row.longitude);
  if (quakeAlert) alerts.push(quakeAlert);
  alerts.sort((a, b) => (LEVEL_ORDER[b.level] || 0) - (LEVEL_ORDER[a.level] || 0));

  return {
    id: row.id,
    visitStatus: row.visit_status || 'buka',
    conditionNote: row.condition_note || '',
    conditionUpdatedAt: row.condition_updated_at || row.updated_at,
    weather: weather || null,
    quakeDistanceKm:
      quake?.latitude != null && row.latitude != null
        ? Math.round(distanceKm(Number(row.latitude), Number(row.longitude), quake.latitude, quake.longitude))
        : null,
    alerts,
    highestLevel: alerts[0]?.level || 'aman',
  };
}

// GET /api/realtime/overview -> ringkasan real-time semua destinasi (dipakai Beranda & Katalog)
router.get('/overview', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT `id`, `title`, `latitude`, `longitude`, `visit_status`, `condition_note`, `condition_updated_at`, `updated_at` FROM `destinations`'
    );
    const [weatherById, quake] = await Promise.all([getWeatherForDestinations(rows), getLatestEarthquake()]);

    const destinations = {};
    for (const row of rows) {
      destinations[row.id] = buildDestinationRealtime(row, weatherById[row.id], quake);
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      updatedAt: new Date().toISOString(),
      earthquake: quake,
      destinations,
    });
  } catch (error) {
    console.error('Error realtime overview:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat info real-time' });
  }
});

// GET /api/realtime/destinations/:id -> info real-time satu destinasi (dipakai halaman Detail)
router.get('/destinations/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT `id`, `title`, `latitude`, `longitude`, `visit_status`, `condition_note`, `condition_updated_at`, `updated_at` FROM `destinations` WHERE `id` = ?',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Destinasi tidak ditemukan' });
    }
    const [weatherById, quake] = await Promise.all([getWeatherForDestinations(rows), getLatestEarthquake()]);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      updatedAt: new Date().toISOString(),
      earthquake: quake,
      data: buildDestinationRealtime(rows[0], weatherById[rows[0].id], quake),
    });
  } catch (error) {
    console.error('Error realtime destination:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat info real-time' });
  }
});

export default router;
