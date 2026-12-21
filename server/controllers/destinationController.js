import pool from '../config/db.js';
import { getMediaCredit } from '../data/tegalMedia.js';

const VALID_VISIT_STATUSES = ['buka', 'waspada', 'tutup'];

function parseGallery(raw) {
  if (!raw) return [];
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

// Terima galeri berupa array string URL atau objek { url, caption, credit }
function normalizeGallery(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((g) => (typeof g === 'string' ? { url: g } : g))
    .filter((g) => g && typeof g.url === 'string' && g.url.trim() !== '')
    .slice(0, 30)
    .map((g) => ({
      url: g.url.trim(),
      caption: g.caption ? String(g.caption).slice(0, 200) : '',
      ...(g.featured ? { featured: true } : {}),
      ...(g.credit && g.credit.text ? { credit: { text: String(g.credit.text), url: String(g.credit.url || '') } } : {}),
    }));
}

function formatDestination(item) {
  return {
    ...item,
    rating: parseFloat(item.rating),
    reviewsCount: item.reviews_count,
    openHours: item.open_hours,
    isFeatured: Boolean(item.is_featured),
    visitStatus: item.visit_status || 'buka',
    conditionNote: item.condition_note || '',
    conditionUpdatedAt: item.condition_updated_at || item.updated_at,
    videoUrl: item.video_url || '',
    gallery: parseGallery(item.gallery),
    ...getMediaCredit(item.image, item.video_url),
    facilities: typeof item.facilities === 'string' ? JSON.parse(item.facilities || '[]') : (item.facilities || []),
  };
}

// GET /api/destinations
export const getDestinations = async (req, res) => {
  try {
    const { search, category, type, featured } = req.query;

    let query = 'SELECT * FROM `destinations` WHERE 1=1';
    const params = [];

    if (featured === 'true' || featured === '1') {
      query += ' AND `is_featured` = 1';
    }

    if (type && type !== 'Semua') {
      query += ' AND `type` = ?';
      params.push(type);
    }

    if (category && category !== 'Semua') {
      query += ' AND `category` = ?';
      params.push(category);
    }

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      query += ' AND (`title` LIKE ? OR `location` LIKE ? OR `category` LIKE ? OR `description` LIKE ?)';
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY `id` ASC';

    const [rows] = await pool.query(query, params);
    const formatted = rows.map(formatDestination);

    res.json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (error) {
    console.error('Error getDestinations:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server', error: error.message });
  }
};

// GET /api/destinations/:id
export const getDestinationById = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM `destinations` WHERE `id` = ?', [id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Destinasi tidak ditemukan' });
    }

    res.json({
      success: true,
      data: formatDestination(rows[0]),
    });
  } catch (error) {
    console.error('Error getDestinationById:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server', error: error.message });
  }
};

// POST /api/destinations
export const createDestination = async (req, res) => {
  try {
    const {
      title,
      type,
      category,
      rating = 4.5,
      reviewsCount = 0,
      price,
      location,
      openHours,
      latitude = null,
      longitude = null,
      image,
      videoUrl = '',
      gallery = [],
      description,
      facilities = [],
      isFeatured = false,
      visitStatus = 'buka',
      conditionNote = '',
    } = req.body;

    if (!title || !type || !category || !price || !location || !description) {
      return res.status(400).json({ success: false, message: 'Harap lengkapi semua data wajib!' });
    }

    const facilitiesJson = JSON.stringify(Array.isArray(facilities) ? facilities : []);
    const safeVisitStatus = VALID_VISIT_STATUSES.includes(visitStatus) ? visitStatus : 'buka';
    const safeConditionNote = conditionNote && String(conditionNote).trim() !== '' ? String(conditionNote).trim() : null;

    const [result] = await pool.query(
      `INSERT INTO \`destinations\` 
       (\`title\`, \`type\`, \`category\`, \`rating\`, \`reviews_count\`, \`price\`, \`location\`, \`open_hours\`, \`latitude\`, \`longitude\`, \`image\`, \`video_url\`, \`gallery\`, \`description\`, \`facilities\`, \`is_featured\`, \`visit_status\`, \`condition_note\`, \`condition_updated_at\`) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        title,
        type,
        category,
        rating,
        reviewsCount,
        price,
        location,
        openHours || null,
        latitude ?? null,
        longitude ?? null,
        image || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=90',
        videoUrl && String(videoUrl).trim() !== '' ? String(videoUrl).trim() : null,
        JSON.stringify(normalizeGallery(gallery)),
        description,
        facilitiesJson,
        isFeatured ? 1 : 0,
        safeVisitStatus,
        safeConditionNote,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Destinasi berhasil ditambahkan',
      data: { id: result.insertId, ...req.body, visitStatus: safeVisitStatus },
    });
  } catch (error) {
    console.error('Error createDestination:', error);
    res.status(500).json({ success: false, message: 'Gagal membuat destinasi', error: error.message });
  }
};

// PUT /api/destinations/:id
export const updateDestination = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      type,
      category,
      rating,
      reviewsCount,
      price,
      location,
      openHours,
      latitude,
      longitude,
      image,
      videoUrl,
      gallery,
      description,
      facilities,
      isFeatured,
      visitStatus,
      conditionNote,
    } = req.body;

    const [existing] = await pool.query('SELECT * FROM `destinations` WHERE `id` = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Destinasi tidak ditemukan' });
    }

    const current = existing[0];
    const facilitiesJson = facilities !== undefined 
      ? JSON.stringify(Array.isArray(facilities) ? facilities : []) 
      : current.facilities;
    const nextImage =
      image !== undefined && String(image).trim() !== '' ? String(image).trim() : current.image;
    const nextVideoUrl =
      videoUrl !== undefined
        ? (String(videoUrl || '').trim() !== '' ? String(videoUrl).trim() : null)
        : current.video_url;
    const nextGallery =
      gallery !== undefined ? JSON.stringify(normalizeGallery(gallery)) : current.gallery;
    const nextVisitStatus =
      visitStatus !== undefined && VALID_VISIT_STATUSES.includes(visitStatus)
        ? visitStatus
        : (current.visit_status || 'buka');
    const nextConditionNote =
      conditionNote !== undefined
        ? (String(conditionNote).trim() !== '' ? String(conditionNote).trim() : null)
        : current.condition_note;
    const statusChanged =
      (visitStatus !== undefined && nextVisitStatus !== current.visit_status) ||
      (conditionNote !== undefined && nextConditionNote !== current.condition_note);

    await pool.query(
      `UPDATE \`destinations\` SET 
        \`title\` = ?, 
        \`type\` = ?, 
        \`category\` = ?, 
        \`rating\` = ?, 
        \`reviews_count\` = ?, 
        \`price\` = ?, 
        \`location\` = ?, 
        \`open_hours\` = ?, 
        \`latitude\` = ?, 
        \`longitude\` = ?, 
        \`image\` = ?, 
        \`video_url\` = ?, 
        \`gallery\` = ?, 
        \`description\` = ?, 
        \`facilities\` = ?, 
        \`is_featured\` = ?,
        \`visit_status\` = ?,
        \`condition_note\` = ?,
        \`condition_updated_at\` = ${statusChanged ? 'NOW()' : '`condition_updated_at`'}
       WHERE \`id\` = ?`,
      [
        title ?? current.title,
        type ?? current.type,
        category ?? current.category,
        rating ?? current.rating,
        reviewsCount ?? current.reviews_count,
        price ?? current.price,
        location ?? current.location,
        openHours ?? current.open_hours,
        latitude !== undefined ? latitude : current.latitude,
        longitude !== undefined ? longitude : current.longitude,
        nextImage,
        nextVideoUrl,
        nextGallery,
        description ?? current.description,
        facilitiesJson,
        isFeatured !== undefined ? (isFeatured ? 1 : 0) : current.is_featured,
        nextVisitStatus,
        nextConditionNote,
        id,
      ]
    );

    res.json({ success: true, message: 'Destinasi berhasil diperbarui' });
  } catch (error) {
    console.error('Error updateDestination:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui destinasi', error: error.message });
  }
};

// PATCH /api/destinations/:id/status - Update cepat kondisi lapangan (Buka / Waspada / Tutup Banjir)
export const updateDestinationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { visitStatus, conditionNote } = req.body;

    if (!visitStatus || !VALID_VISIT_STATUSES.includes(visitStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Status kunjungan tidak valid! Gunakan: buka, waspada, atau tutup.',
      });
    }

    const cleanNote =
      conditionNote !== undefined && String(conditionNote).trim() !== ''
        ? String(conditionNote).trim()
        : null;

    const [result] = await pool.query(
      'UPDATE `destinations` SET `visit_status` = ?, `condition_note` = ?, `condition_updated_at` = NOW() WHERE `id` = ?',
      [visitStatus, cleanNote, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Destinasi tidak ditemukan' });
    }

    res.json({
      success: true,
      message: 'Status kondisi destinasi berhasil diperbarui!',
      data: { id: Number(id), visitStatus, conditionNote: cleanNote || '' },
    });
  } catch (error) {
    console.error('Error updateDestinationStatus:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui status kondisi', error: error.message });
  }
};

// DELETE /api/destinations/:id
export const deleteDestination = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query('DELETE FROM `destinations` WHERE `id` = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Destinasi tidak ditemukan' });
    }

    res.json({ success: true, message: 'Destinasi berhasil dihapus' });
  } catch (error) {
    console.error('Error deleteDestination:', error);
    res.status(500).json({ success: false, message: 'Gagal menghapus destinasi', error: error.message });
  }
};
