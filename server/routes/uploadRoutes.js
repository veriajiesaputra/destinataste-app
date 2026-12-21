import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import pool from '../config/db.js';

// Gunakan memoryStorage agar file disimpan permanen ke TiDB/MySQL (tidak hilang saat Render restart)
const storage = multer.memoryStorage();

const ALLOWED_VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];

// Filter tipe file gambar (termasuk GIF bergerak) & video pendek
const fileFilter = (req, file, cb) => {
  const allowedMimes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/svg+xml',
  ];
  if (
    allowedMimes.includes(file.mimetype) ||
    file.mimetype.startsWith('image/') ||
    ALLOWED_VIDEO_MIMES.includes(file.mimetype)
  ) {
    cb(null, true);
  } else {
    cb(new Error('Format berkas tidak didukung! Unggah gambar (JPG, PNG, WebP, GIF, SVG) atau video (MP4, WebM).'), false);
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
    const data = row.data;
    res.setHeader('Content-Type', row.mimetype || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Accept-Ranges', 'bytes');

    // Dukungan HTTP Range agar video bisa diputar & di-seek (wajib untuk Safari/iPhone)
    const range = req.headers.range;
    if (range && /^bytes=\d*-\d*$/.test(range)) {
      const [startStr, endStr] = range.replace('bytes=', '').split('-');
      let start = startStr === '' ? data.length - parseInt(endStr, 10) : parseInt(startStr, 10);
      let end = startStr === '' || endStr === '' ? data.length - 1 : parseInt(endStr, 10);
      start = Math.max(0, start);
      end = Math.min(end, data.length - 1);
      if (Number.isNaN(start) || Number.isNaN(end) || start > end) {
        res.setHeader('Content-Range', `bytes */${data.length}`);
        return res.status(416).end();
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${data.length}`);
      res.setHeader('Content-Length', end - start + 1);
      return res.end(data.subarray(start, end + 1));
    }

    res.setHeader('Content-Length', data.length);
    return res.end(data);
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
      const isVideo = req.file.mimetype.startsWith('video/');
      let ext = path.extname(req.file.originalname).toLowerCase() || (isVideo ? '.mp4' : '.jpg');
      let { buffer, mimetype } = req.file;

      // Foto (JPG/PNG/HEIC dll) otomatis diubah ke WebP berkualitas tinggi.
      // GIF & SVG dibiarkan asli supaya animasi / vektornya tetap utuh.
      if (!isVideo && !/gif|svg/i.test(mimetype)) {
        try {
          buffer = await sharp(buffer, { failOn: 'none' })
            .rotate()
            .resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 90, smartSubsample: true, effort: 4 })
            .toBuffer();
          mimetype = 'image/webp';
          ext = '.webp';
        } catch (convErr) {
          console.warn('Konversi WebP gagal, simpan file asli:', convErr.message);
        }
      }

      const filename = (isVideo ? 'vid-' : 'img-') + uniqueSuffix + ext;

      await pool.query(
        'INSERT INTO `uploaded_images` (`filename`, `mimetype`, `data`, `size`) VALUES (?, ?, ?, ?)',
        [filename, mimetype, buffer, buffer.length]
      );

      const forwardedProto = req.headers['x-forwarded-proto'];
      const proto = forwardedProto ? String(forwardedProto).split(',')[0].trim() : req.protocol;
      const host = req.get('host');
      const baseUrl = (process.env.PUBLIC_API_URL || `${proto}://${host}`).replace(/\/+$/, '');
      const fileUrl = `${baseUrl}/uploads/${filename}`;

      return res.json({
        success: true,
        message: req.file.mimetype.startsWith('video/') ? 'Video berhasil diunggah!' : 'Berkas gambar berhasil diunggah!',
        url: fileUrl,
        filename,
        size: buffer.length,
        mimetype,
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
