import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';

import connectDB from './config/db.js';
import { configureCloudinary, isCloudinaryConfigured } from './config/cloudinary.js';
import { getGeminiConfigStatus } from './services/aiService.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { ensureDefaultData } from './utils/seed.js';

import authRoutes from './routes/authRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import issueRoutes from './routes/issueRoutes.js';
import { COMPLAINT_CATEGORIES, SEVERITY_LEVELS, COMPLAINT_STATUSES } from './config/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();

// Trust proxy when deployed behind reverse proxy
app.set('trust proxy', 1);

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV !== 'production' && /^http:\/\/localhost:\d+$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Gentle rate limiting for API protection
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again shortly.' },
});
app.use('/api', apiLimiter);

// Serve locally uploaded images safely (only image files)
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    dotfiles: 'deny',
    index: false,
    maxAge: '1d',
  })
);

// Health & metadata endpoints (never expose secret keys)
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'CivicEye AI Backend',
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    ai: getGeminiConfigStatus(),
    storage: isCloudinaryConfigured() ? 'cloudinary' : 'local',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    success: true,
    categories: COMPLAINT_CATEGORIES,
    severities: SEVERITY_LEVELS,
    statuses: COMPLAINT_STATUSES,
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/departments', departmentRoutes);

// 404 & global error handling
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  configureCloudinary();
  const aiStatus = getGeminiConfigStatus();
  if (aiStatus.configured) {
    console.log(`[AI] Gemini Vision configured with model: ${aiStatus.model}`);
  } else {
    console.log(
      '[AI] Gemini API key not set in backend/.env — AI analysis will prompt configuration until set.'
    );
  }

  try {
    await connectDB();
    await ensureDefaultData();
    console.log('[Seed] Default departments and dev demo accounts ready.');
  } catch (error) {
    console.error('[Startup] Database initialization failed. Retrying server bind anyway so /api/health reports status.');
  }

  app.listen(PORT, () => {
    console.log(`[CivicEye AI] Server running on http://localhost:${PORT}`);
  });
};

startServer();

export default app;
