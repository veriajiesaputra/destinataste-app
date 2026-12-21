import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from server/.env or root .env
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

import { initializeDatabase } from './scripts/initDb.js';
import { startLocalGemini, stopLocalGemini } from './services/geminiService.js';
import destinationRoutes from './routes/destinationRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import authRoutes from './routes/authRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import favoriteRoutes from './routes/favoriteRoutes.js';
import uploadRoutes, { serveUploadedImage } from './routes/uploadRoutes.js';
import realtimeRoutes from './routes/realtimeRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());

// Serve static uploaded files (fallback lokal) lalu sajikan gambar permanen dari database
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  })
);
app.get('/uploads/:filename', serveUploadedImage);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/destinations', destinationRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/realtime', realtimeRoutes);
app.use('/api/media', mediaRoutes);

// Root & Healthcheck
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Selamat datang di DestinaTaste API! Backend aktif melayani.',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'DestinaTaste Backend API dengan AI Chatbot Gemini aktif!',
  });
});

// Cegah proses crash karena unhandled promise rejection / exception non-fatal
process.on('unhandledRejection', (reason) => {
  console.error('⚠️ Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught Exception:', err);
});

// Auto initialize database, start gemini-web2api, and start server
async function startServer() {
  try {
    await initializeDatabase();
  } catch (dbErr) {
    console.warn('⚠️ Inisialisasi database percobaan pertama gagal, mencoba ulang dalam 3 detik...', dbErr.message);
    await new Promise((r) => setTimeout(r, 3000));
    try {
      await initializeDatabase();
    } catch (retryErr) {
      console.error('⚠️ Database belum siap saat startup (server tetap dijalankan):', retryErr.message);
    }
  }

  try {
    await startLocalGemini();

    app.listen(PORT, () => {
      console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
      console.log(`📡 Endpoints:`);
      console.log(`   - Chatbot: http://localhost:${PORT}/api/chat`);
      console.log(`   - Auth:    http://localhost:${PORT}/api/auth/login`);
      console.log(`   - Dest:    http://localhost:${PORT}/api/destinations`);
    });
  } catch (error) {
    console.error('❌ Gagal menjalankan server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  stopLocalGemini();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopLocalGemini();
  process.exit(0);
});

startServer();
