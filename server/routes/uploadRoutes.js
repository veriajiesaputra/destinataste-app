import express from 'express';
import multer from 'multer';
import path from 'path';
import pool from '../config/db.js';

// Gunakan memoryStorage agar file disimpan permanen ke TiDB/MySQL (tidak hilang saat Render restart)
const storage = multer.memoryStorage();

// Filter tipe file gambar
const fileFilter = (req, file, cb) => {
  const allowedMimes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/svg+xml',
  ];
  if (allowedMimes.includes(file.mimetype) || file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Format berkas tidak didukung! Harap unggah berkas gambar (JPG, PNG, WebP, GIF, SVG).'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // Maksimal 5MB (aman untuk TiDB Cloud single-row limit)
});

// Handler menyajikan gambar langsung dari database TiDB/MySQL
export const serveUploadedImage = async (req, res) => {
  try {
    const { filename } = req.params;
    const [rows] = await pool.query(
      'SELECT `mimetype`, `data` FROM `uploaded_images` WHERE `filename` = ? LIMIT 1',
      [filename]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Gambar tidak ditemukan' });
    }

    const row = rows[0];
    res.setHeader('Content-Type', row.mimetype || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.send(row.data);
  } catch (error) {
    console.error('Error serveUploadedImage:', error);
    return res.status(500).json({ success: false, message: 'Gagal memuat gambar' });
  }
};

const router = express.Router();

// POST /api/upload
router.post('/', (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'Ukuran berkas terlalu besar! Maksimal 5 MB.' });
      }
      return res.status(400).json({ success: false, message: 'Gagal mengunggah berkas: ' + err.message });
    } else if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Tidak ada berkas gambar yang dipilih!' });
    }

    try {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
      const filename = 'img-' + uniqueSuffix + ext;

      await pool.query(
        'INSERT INTO `uploaded_images` (`filename`, `mimetype`, `data`, `size`) VALUES (?, ?, ?, ?)',
        [filename, req.file.mimetype, req.file.buffer, req.file.size]
      );

      const forwardedProto = req.headers['x-forwarded-proto'];
      const proto = forwardedProto ? String(forwardedProto).split(',')[0].trim() : req.protocol;
      const host = req.get('host');
      const baseUrl = (process.env.PUBLIC_API_URL || `${proto}://${host}`).replace(/\/+$/, '');
      const fileUrl = `${baseUrl}/uploads/${filename}`;

      return res.json({
        success: true,
        message: 'Berkas gambar berhasil diunggah!',
        url: fileUrl,
        filename,
        size: req.file.size,
        mimetype: req.file.mimetype,
      });
    } catch (dbErr) {
      console.error('Error menyimpan gambar ke database:', dbErr);
      return res.status(500).json({
        success: false,
        message: 'Gagal menyimpan berkas gambar ke database: ' + dbErr.message,
      });
    }
  });
});

// Alias route: GET /api/upload/:filename
router.get('/:filename', serveUploadedImage);

export default router;
