import { createServer } from 'http';
import app from './app';
import { env, validateEnv } from './config/env';
import { testConnection, closeConnection } from './config/db';
import { connectRedis, disconnectRedis } from './config/redis';
import { initializeSocket } from './config/socket';
import { initializeSocketHandlers } from './sockets';
import { initializeJobs, stopJobs, getJobStatus } from './jobs';
import { logger } from './utils/logger';

// Validate environment variables
try {
  validateEnv();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error('❌ Environment validation failed:', message);
  process.exit(1);
}

// Create HTTP server
const server = createServer(app);

// Initialize Socket.IO
const io = initializeSocket(server);

// Shutdown mutex to prevent double shutdown
let isShuttingDown = false;

// Graceful shutdown function
const gracefulShutdown = async (signal: string) => {
  if (isShuttingDown) {
    logger.info(`Shutdown already in progress, ignoring ${signal}`);
    return;
  }
  isShuttingDown = true;

  try {
    // Stop all scheduled jobs
    stopJobs();
    logger.info('✅ Background jobs stopped');

    // Close Socket.IO connections
    io.close(() => {
      logger.info('✅ Socket.IO connections closed');
    });

    // Close database connections
    await closeConnection();

    // Close Redis connections
    await disconnectRedis();

    // Close HTTP server
    server.close(() => {
      logger.info('✅ HTTP server closed');
      process.exit(0);
    });

    // Force close after 10 seconds
    setTimeout(() => {
      logger.error('❌ Forced shutdown after timeout');
      process.exit(1);
    }, 10000);

  } catch (error) {
    logger.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
};

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('❌ Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});

// Start server
const startServer = async () => {
  try {
    // Test database connection
    const dbConnected = await testConnection();
    if (!dbConnected) {
      throw new Error('Database connection failed');
    }

    // Connect to Redis
    await connectRedis();

    // Initialize socket handlers
    initializeSocketHandlers(io);
    logger.info('✅ Socket handlers initialized');

    // Initialize and start background jobs
    if (env.NODE_ENV === 'production') {
      initializeJobs();
      
      // Log job status
      const jobStatus = getJobStatus();
      logger.info('✅ Background jobs initialized');
      Object.entries(jobStatus).forEach(([name, status]) => {
        if (status.isRunning) {
          const intervalMins = status.intervalMs ? status.intervalMs / 60000 : 0;
          logger.info(`   - ${name}: running (every ${intervalMins} minutes)`);
        }
      });
    } else {
      logger.info('⏭️  Background jobs skipped in development mode');
    }

    // Start HTTP server
    server.listen(env.PORT, () => {
      logger.info(`🚀 GreedhunterAcademy Backend started successfully!`);
      logger.info(`📍 Server running on port ${env.PORT}`);
      logger.info(`🌍 Environment: ${env.NODE_ENV}`);
      logger.info(`🔗 Health check: http://localhost:${env.PORT}/api/health`);
      logger.info(`🔗 Ready check: http://localhost:${env.PORT}/api/ready`);
    });

  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// Start the application
startServer();
