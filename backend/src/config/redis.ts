import { createClient, RedisClientType } from 'redis';
import { env } from './env';
import { logger } from '../utils/logger';

let redisClient: RedisClientType;

// Create Redis client
export const createRedisClient = (): RedisClientType => {
  redisClient = createClient({
    url: env.REDIS_URL,
    socket: {
      connectTimeout: 60000,
    },
  });

  // Handle connection events
  redisClient.on('error', (err) => {
    logger.error('Redis Client Error:', err);
  });

  redisClient.on('connect', () => {
    logger.info('✅ Redis client connected');
  });

  redisClient.on('ready', () => {
    logger.info('✅ Redis client ready');
  });

  redisClient.on('end', () => {
    logger.info('✅ Redis client disconnected');
  });

  return redisClient;
};

// Get Redis client instance
export const getRedisClient = (): RedisClientType => {
  if (!redisClient) {
    return createRedisClient();
  }
  return redisClient;
};

// Connect to Redis
export const connectRedis = async (): Promise<void> => {
  try {
    const client = getRedisClient();
    await client.connect();
  } catch (error) {
    logger.error('Failed to connect to Redis:', error);
    throw error;
  }
};

// Disconnect from Redis
export const disconnectRedis = async (): Promise<void> => {
  try {
    if (redisClient) {
      await redisClient.disconnect();
    }
  } catch (error) {
    logger.error('Error disconnecting from Redis:', error);
  }
};

// Set key-value pair with optional expiry
export const setCache = async (
  key: string,
  value: string,
  expirySeconds?: number
): Promise<void> => {
  try {
    const client = getRedisClient();
    if (expirySeconds) {
      await client.setEx(key, expirySeconds, value);
    } else {
      await client.set(key, value);
    }
  } catch (error) {
    logger.error('Error setting cache:', error);
  }
};

// Get value by key
export const getCache = async (key: string): Promise<string | null> => {
  try {
    const client = getRedisClient();
    return await client.get(key);
  } catch (error) {
    logger.error('Error getting cache:', error);
    return null;
  }
};

// Delete key
export const deleteCache = async (key: string): Promise<void> => {
  try {
    const client = getRedisClient();
    await client.del(key);
  } catch (error) {
    logger.error('Error deleting cache:', error);
  }
};

// Set multiple keys
export const setMultipleCache = async (keyValuePairs: Record<string, string>): Promise<void> => {
  try {
    const client = getRedisClient();
    const pipeline = client.multi();
    Object.entries(keyValuePairs).forEach(([key, value]) => {
      pipeline.set(key, value);
    });
    await pipeline.exec();
  } catch (error) {
    logger.error('Error setting multiple cache:', error);
  }
};
