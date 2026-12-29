const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { globalLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const AppError = require('./utils/AppError');
const { getAiStatus } = require('./services/aiService');
const { getActiveProvider } = require('./services/storageService');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const documentRoutes = require('./routes/documentRoutes');
const folderRoutes = require('./routes/folderRoutes');
const shareRoutes = require('./routes/shareRoutes');
const aiRoutes = require('./routes/aiRoutes');
const activityRoutes = require('./routes/activityRoutes');
const userRoutes = require('./routes/userRoutes');

const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  // CORS configuration
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new AppError(`Origin ${origin} is not allowed by CORS.`, 403, 'CORS_DENIED'));
      },
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
    })
  );

  app.use(globalLimiter);

  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Health & info endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      service: 'DocuVault API',
      status: 'ok',
      environment: env.nodeEnv,
      storageProvider: getActiveProvider(),
      ai: getAiStatus(),
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/folders', folderRoutes);
  app.use('/api/shares', shareRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/activities', activityRoutes);
  app.use('/api/users', userRoutes);

  // 404 & error handler
  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
