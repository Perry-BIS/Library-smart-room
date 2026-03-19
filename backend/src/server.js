/**
 * UMKC SmartRoom Express Server
 * Main entry point for the API
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const redis = require('redis');

// Services
const CreditScoringEngine = require('./services/CreditScoringEngine');
const DynamicReleaseManager = require('./services/DynamicReleaseManager');
const WaitlistManager = require('./services/WaitlistManager');

// Routes
const authRoutes = require('./routes/auth');
const reservationRoutes = require('./routes/reservations');
const roomRoutes = require('./routes/rooms');
const creditRoutes = require('./routes/credit');
const waitlistRoutes = require('./routes/waitlist');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 5000;

// Database connection (optional in dev mode)
let dbPool = null;
let redisClient = null;
let creditEngine = null;
let waitlistManager = null;
let releaseManager = null;

try {
  dbPool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });
  console.log('✅ Database pool created');
} catch (error) {
  console.warn('⚠️  Database connection not configured:', error.message);
}

// Redis connection (optional in dev mode)
try {
  redisClient = redis.createClient({
    url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
    password: process.env.REDIS_PASSWORD || undefined,
  });

  redisClient.on('error', (err) => console.error('Redis Client Error', err));
  redisClient.on('connect', () => console.log('✅ Redis connected'));

  (async () => {
    try {
      await redisClient.connect();
    } catch (error) {
      console.warn('⚠️  Redis not available:', error.message);
      redisClient = null;
    }
  })();
} catch (error) {
  console.warn('⚠️  Redis connection not configured:', error.message);
}

// Initialize services (only if database is available)
if (dbPool && redisClient) {
  creditEngine = new CreditScoringEngine(dbPool, redisClient);
  waitlistManager = new WaitlistManager(dbPool, redisClient);
  releaseManager = new DynamicReleaseManager(dbPool, redisClient, creditEngine, waitlistManager);
  console.log('✅ Services initialized');
} else {
  console.warn('⚠️  Running in limited mode - database services not available');
}

// Start background monitoring (if available)
if (releaseManager) {
  releaseManager.startMonitoring();
}

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || 900000), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || 100),
  message: 'Too many requests from this IP, please try again later.',
});

app.use('/api/', limiter);

// Make services available to routes
app.locals.db = dbPool;
app.locals.redis = redisClient;
app.locals.creditEngine = creditEngine;
app.locals.waitlistManager = waitlistManager;
app.locals.releaseManager = releaseManager;

// Health check
app.get('/health', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    database: 'not configured',
    redis: 'not configured',
  };

  try {
    if (dbPool) {
      await dbPool.query('SELECT 1');
      health.database = 'connected';
    }
  } catch (error) {
    health.database = 'error: ' + error.message;
  }

  try {
    if (redisClient && redisClient.isReady) {
      const redisPing = await redisClient.ping();
      health.redis = redisPing === 'PONG' ? 'connected' : 'disconnected';
    }
  } catch (error) {
    health.redis = 'error: ' + error.message;
  }

  res.json(health);
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/credit', creditRoutes);
app.use('/api/waitlist', waitlistRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM signal received: closing HTTP server');
  if (dbPool) await dbPool.end();
  if (redisClient && redisClient.isOpen) await redisClient.quit();
  process.exit(0);
});

// Start server
app.listen(PORT, () => {
  console.log(`
    ╔════════════════════════════════════════════╗
    ║   🎓 UMKC SmartRoom API Server            ║
    ║   📍 Port: ${PORT}                         ║
    ║   🌍 Environment: ${process.env.NODE_ENV}  ║
    ║   ⏰ Started: ${new Date().toLocaleTimeString()} ║
    ╚════════════════════════════════════════════╝
  `);
});

module.exports = app;
