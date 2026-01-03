import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import config from './config/config';
import { getCorsConfig } from './config/cors';
import { errorHandler } from './middlewares/error.middleware';
import { rateLimitMiddleware } from './middlewares/rateLimit.middleware';
import { securityMiddleware, additionalSecurityHeaders } from './middlewares/security.middleware';
import { requestLogger, requestContext } from './middlewares/requestLogger.middleware';
import { sanitizeRequest } from './middlewares/sanitize.middleware';
import { testConnection } from './config/db';
import { getRedisClient } from './config/redis';
import routes from './routes';

// Extend Request to include rawBody for webhook verification
declare global {
  namespace Express {
    interface Request {
      rawBody?: Buffer;
    }
  }
}

// Create Express app
const app = express();

// Request timeout middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  // Set request timeout (30 seconds default)
  req.setTimeout(config.server.requestTimeout, () => {
    res.status(408).json({
      success: false,
      message: 'Request timeout',
      code: 'REQUEST_TIMEOUT',
      requestId: req.requestId,
    });
  });
  next();
});

// Request context (adds requestId and startTime)
app.use(requestContext);

// Request logging (development and production)
if (env.NODE_ENV !== 'test') {
  app.use(requestLogger);
}

// Security middleware (Helmet with comprehensive headers)
app.use(securityMiddleware);
app.use(additionalSecurityHeaders);

// Rate limiting (MUST be early to reduce CPU abuse)
app.use(rateLimitMiddleware);

// CORS configuration (using centralized config)
app.use(cors(getCorsConfig()));

// Body parsing middleware
// Capture raw body for webhook signature verification
app.use(express.json({
  limit: config.server.bodyLimit,
  verify: (req: Request, _res: Response, buf: Buffer) => {
    // Store raw body for webhook endpoints
    if (req.originalUrl?.includes('/webhook')) {
      req.rawBody = buf;
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: config.server.bodyLimit }));
app.use(cookieParser());

// Input sanitization middleware (XSS prevention)
app.use(sanitizeRequest);

// Compression middleware
app.use(compression({
  level: 6,
  threshold: 1024, // Only compress responses larger than 1KB
  filter: (req, res) => {
    // Don't compress if client doesn't accept
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
}));

// Health check endpoint (before routes, no auth required)
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'GreedhunterAcademy Backend is running',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    version: '1.0.0',
  });
});

// Ready check endpoint (includes ACTUAL dependency checks)
app.get('/api/ready', async (_req, res) => {
  const checks: Record<string, { status: string; latency?: number; error?: string }> = {};
  let overallStatus = 'READY';
  const startTime = Date.now();

  // Check database connection
  try {
    const dbStart = Date.now();
    const dbConnected = await testConnection();
    checks.database = {
      status: dbConnected ? 'healthy' : 'unhealthy',
      latency: Date.now() - dbStart,
    };
    if (!dbConnected) overallStatus = 'DEGRADED';
  } catch (error) {
    checks.database = {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    overallStatus = 'DEGRADED';
  }

  // Check Redis connection
  try {
    const redisStart = Date.now();
    const redis = getRedisClient();
    await redis.ping();
    checks.redis = {
      status: 'healthy',
      latency: Date.now() - redisStart,
    };
  } catch (error) {
    checks.redis = {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    // Redis is optional, so don't degrade status
    checks.redis.status = 'unavailable';
  }

  const statusCode = overallStatus === 'READY' ? 200 : 503;
  
  res.status(statusCode).json({
    status: overallStatus,
    timestamp: new Date().toISOString(),
    responseTime: Date.now() - startTime,
    checks,
  });
});

// Metrics endpoint for monitoring (Prometheus-compatible)
app.get('/api/metrics', (_req, res) => {
  const memoryUsage = process.memoryUsage();
  const uptime = process.uptime();

  // Basic Prometheus-style metrics
  const metrics = `
# HELP nodejs_heap_used_bytes Node.js heap used in bytes
# TYPE nodejs_heap_used_bytes gauge
nodejs_heap_used_bytes ${memoryUsage.heapUsed}

# HELP nodejs_heap_total_bytes Node.js heap total in bytes
# TYPE nodejs_heap_total_bytes gauge
nodejs_heap_total_bytes ${memoryUsage.heapTotal}

# HELP nodejs_external_bytes Node.js external memory in bytes
# TYPE nodejs_external_bytes gauge
nodejs_external_bytes ${memoryUsage.external}

# HELP nodejs_rss_bytes Node.js RSS in bytes
# TYPE nodejs_rss_bytes gauge
nodejs_rss_bytes ${memoryUsage.rss}

# HELP process_uptime_seconds Process uptime in seconds
# TYPE process_uptime_seconds gauge
process_uptime_seconds ${uptime}

# HELP nodejs_version_info Node.js version info
# TYPE nodejs_version_info gauge
nodejs_version_info{version="${process.version}"} 1
  `.trim();

  res.set('Content-Type', 'text/plain; version=0.0.4');
  res.send(metrics);
});

// API routes
app.use('/api', routes);

// 404 handler - catch all unmatched routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
    requestId: req.requestId,
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

export default app;
