/**
 * Cache Service
 * Redis-based caching with automatic serialization
 * 
 * Features:
 * - Automatic JSON serialization/deserialization
 * - TTL management
 * - Cache invalidation patterns
 * - Namespace-based organization
 */

import { getRedisClient } from '../config/redis';
import config, { getCacheKey, CACHE_KEYS } from '../config/config';
import { logger } from './logger';

const LOG_PREFIX = '[Cache]';

/**
 * Get value from cache
 */
export async function getFromCache<T>(
  namespace: string,
  key: string
): Promise<T | null> {
  try {
    const redis = getRedisClient();
    const cacheKey = getCacheKey(namespace, key);
    const data = await redis.get(cacheKey);
    
    if (!data) {
      return null;
    }

    return JSON.parse(data) as T;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting from cache`, { error, namespace, key });
    return null;
  }
}

/**
 * Set value in cache
 */
export async function setInCache<T>(
  namespace: string,
  key: string,
  value: T,
  ttlSeconds?: number
): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const cacheKey = getCacheKey(namespace, key);
    const ttl = ttlSeconds || config.redis.defaultTTL;
    
    await redis.setEx(cacheKey, ttl, JSON.stringify(value));
    
    logger.debug(`${LOG_PREFIX} Set cache`, { namespace, key, ttl });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error setting cache`, { error, namespace, key });
    return false;
  }
}

/**
 * Delete value from cache
 */
export async function deleteFromCache(namespace: string, key: string): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const cacheKey = getCacheKey(namespace, key);
    await redis.del(cacheKey);
    
    logger.debug(`${LOG_PREFIX} Deleted from cache`, { namespace, key });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error deleting from cache`, { error, namespace, key });
    return false;
  }
}

/**
 * Delete all keys matching a pattern
 */
export async function deleteByPattern(pattern: string): Promise<number> {
  try {
    const redis = getRedisClient();
    const fullPattern = `${config.redis.keyPrefix}${pattern}`;
    
    let cursor = '0';
    let deletedCount = 0;
    
    do {
      const result = await redis.scan(cursor, { MATCH: fullPattern, COUNT: 100 });
      cursor = String(result.cursor);
      
      if (result.keys.length > 0) {
        await redis.del(result.keys);
        deletedCount += result.keys.length;
      }
    } while (cursor !== '0');
    
    logger.info(`${LOG_PREFIX} Deleted by pattern`, { pattern, deletedCount });
    return deletedCount;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error deleting by pattern`, { error, pattern });
    return 0;
  }
}

/**
 * Get or set value in cache (cache-aside pattern)
 */
export async function getOrSet<T>(
  namespace: string,
  key: string,
  fetchFn: () => Promise<T>,
  ttlSeconds?: number
): Promise<T> {
  // Try to get from cache first
  const cached = await getFromCache<T>(namespace, key);
  if (cached !== null) {
    logger.debug(`${LOG_PREFIX} Cache hit`, { namespace, key });
    return cached;
  }

  // Cache miss - fetch from source
  logger.debug(`${LOG_PREFIX} Cache miss`, { namespace, key });
  const value = await fetchFn();
  
  // Store in cache
  await setInCache(namespace, key, value, ttlSeconds);
  
  return value;
}

/**
 * Invalidate user cache
 */
export async function invalidateUserCache(userId: string): Promise<void> {
  await deleteFromCache(CACHE_KEYS.USER, userId);
  await deleteFromCache(CACHE_KEYS.SESSION, userId);
}

/**
 * Invalidate course cache
 */
export async function invalidateCourseCache(courseId: string): Promise<void> {
  await deleteFromCache(CACHE_KEYS.COURSE, courseId);
  await deleteByPattern(`${CACHE_KEYS.COURSES_LIST}:*`);
}

/**
 * Invalidate enrollment cache
 */
export async function invalidateEnrollmentCache(userId: string, courseId?: string): Promise<void> {
  if (courseId) {
    await deleteFromCache(CACHE_KEYS.ENROLLMENT, `${userId}:${courseId}`);
  }
  await deleteByPattern(`${CACHE_KEYS.ENROLLMENT}:${userId}:*`);
}

/**
 * Cache user profile
 */
export async function cacheUserProfile(userId: string, profile: any): Promise<void> {
  await setInCache(CACHE_KEYS.USER, userId, profile, config.cache.userProfile);
}

/**
 * Get cached user profile
 */
export async function getCachedUserProfile(userId: string): Promise<any | null> {
  return getFromCache(CACHE_KEYS.USER, userId);
}

/**
 * Cache course data
 */
export async function cacheCourse(courseId: string, course: any): Promise<void> {
  await setInCache(CACHE_KEYS.COURSE, courseId, course, config.cache.courseDetail);
}

/**
 * Get cached course
 */
export async function getCachedCourse(courseId: string): Promise<any | null> {
  return getFromCache(CACHE_KEYS.COURSE, courseId);
}

/**
 * Cache session data
 */
export async function cacheSession(sessionId: string, sessionData: any): Promise<void> {
  await setInCache(CACHE_KEYS.SESSION, sessionId, sessionData, config.cache.session);
}

/**
 * Get cached session
 */
export async function getCachedSession(sessionId: string): Promise<any | null> {
  return getFromCache(CACHE_KEYS.SESSION, sessionId);
}

/**
 * Increment a counter in cache (for rate limiting, etc.)
 */
export async function incrementCounter(
  namespace: string,
  key: string,
  ttlSeconds: number
): Promise<number> {
  try {
    const redis = getRedisClient();
    const cacheKey = getCacheKey(namespace, key);
    
    const count = await redis.incr(cacheKey);
    
    // Set expiry on first increment
    if (count === 1) {
      await redis.expire(cacheKey, ttlSeconds);
    }
    
    return count;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error incrementing counter`, { error, namespace, key });
    return 0;
  }
}

/**
 * Check if a key exists in cache
 */
export async function existsInCache(namespace: string, key: string): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const cacheKey = getCacheKey(namespace, key);
    const exists = await redis.exists(cacheKey);
    return exists === 1;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error checking existence`, { error, namespace, key });
    return false;
  }
}

/**
 * Get TTL of a key
 */
export async function getTTL(namespace: string, key: string): Promise<number> {
  try {
    const redis = getRedisClient();
    const cacheKey = getCacheKey(namespace, key);
    return await redis.ttl(cacheKey);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting TTL`, { error, namespace, key });
    return -1;
  }
}

export { CACHE_KEYS };

// Cache TTL constants (in seconds)
export const TTL = {
  SHORT: 300,    // 5 minutes
  MEDIUM: 1800,  // 30 minutes
  LONG: 3600,    // 1 hour
  EXTRA_LONG: 86400, // 24 hours
} as const;
