import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from './env';
import config from './config';
import { logger } from '../utils/logger';

// Create the connection with proper pool configuration
const client = postgres(env.DATABASE_URL, {
  max: config.database.pool.max,
  idle_timeout: config.database.pool.idleTimeout,
  connect_timeout: config.database.pool.connectionTimeout,
  max_lifetime: 60 * 30, // 30 minutes max connection lifetime
  prepare: true, // Use prepared statements for better performance
  // Connection transform for logging
  onnotice: (notice) => {
    logger.debug('[DB] Notice:', { message: notice.message });
  },
});

// Create the database instance
export const db = drizzle(client, {
  logger: env.NODE_ENV === 'development',
});

// Connection health status
let isConnected = false;
let lastHealthCheck = 0;
const HEALTH_CHECK_INTERVAL = 30000; // 30 seconds

// Test the connection
export const testConnection = async (): Promise<boolean> => {
  try {
    await client`SELECT 1`;
    isConnected = true;
    lastHealthCheck = Date.now();
    
    if (env.NODE_ENV !== 'test') {
      logger.info('✅ Database connection successful');
    }
    
    return true;
  } catch (error) {
    isConnected = false;
    logger.error('❌ Database connection failed:', error);
    return false;
  }
};

// Get connection status (cached for performance)
export const isConnectionHealthy = async (): Promise<boolean> => {
  const now = Date.now();
  
  // Use cached status if recent
  if (now - lastHealthCheck < HEALTH_CHECK_INTERVAL) {
    return isConnected;
  }
  
  return testConnection();
};

// Get connection pool stats
export const getPoolStats = (): { connected: boolean; lastCheck: Date } => {
  return {
    connected: isConnected,
    lastCheck: new Date(lastHealthCheck),
  };
};

// Close the connection (for graceful shutdown)
export const closeConnection = async (): Promise<void> => {
  try {
    await client.end();
    isConnected = false;
    logger.info('✅ Database connection closed');
  } catch (error) {
    logger.error('❌ Error closing database connection:', error);
  }
};

// Export the raw client for advanced use cases
export { client as pgClient };
