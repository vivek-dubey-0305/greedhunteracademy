/**
 * GeoIP Utilities
 * IP-based geolocation helpers
 * 
 * Note: For production, consider using a proper GeoIP database like MaxMind
 * or a service like ipapi.co, ipinfo.io, or similar
 */

import { logger } from './logger';

export interface GeoLocation {
  ip: string;
  country?: string;
  countryCode?: string;
  region?: string;
  city?: string;
  timezone?: string;
  latitude?: number;
  longitude?: number;
  isp?: string;
  isVpn?: boolean;
  isProxy?: boolean;
}

/**
 * Check if IP is a private/local IP
 * @param ip - IP address to check
 * @returns Whether IP is private
 */
export function isPrivateIP(ip: string): boolean {
  // IPv4 private ranges
  const privateRanges = [
    /^10\./,                         // 10.0.0.0 - 10.255.255.255
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./, // 172.16.0.0 - 172.31.255.255
    /^192\.168\./,                   // 192.168.0.0 - 192.168.255.255
    /^127\./,                        // 127.0.0.0 - 127.255.255.255 (loopback)
    /^0\./,                          // 0.0.0.0 - 0.255.255.255
    /^169\.254\./,                   // Link-local
  ];
  
  // IPv6 private/loopback
  if (ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fc00:') || ip.startsWith('fd00:')) {
    return true;
  }
  
  return privateRanges.some(range => range.test(ip));
}

/**
 * Validate IP address format
 * @param ip - IP to validate
 * @returns Whether IP is valid
 */
export function isValidIP(ip: string): boolean {
  // IPv4
  const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (ipv4Pattern.test(ip)) {
    const parts = ip.split('.').map(Number);
    return parts.every(part => part >= 0 && part <= 255);
  }
  
  // IPv6 (simplified check)
  const ipv6Pattern = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
  return ipv6Pattern.test(ip) || ip.includes('::');
}

/**
 * Normalize IP address
 * Handles IPv4-mapped IPv6 addresses
 * @param ip - IP to normalize
 * @returns Normalized IP
 */
export function normalizeIP(ip: string): string {
  if (!ip) return '';
  
  // Handle IPv4-mapped IPv6 (::ffff:192.168.1.1)
  if (ip.startsWith('::ffff:')) {
    return ip.substring(7);
  }
  
  return ip.trim();
}

/**
 * Get country from IP using free API
 * Note: For production, use a paid service or local database
 * @param ip - IP address
 * @returns GeoLocation data
 */
export async function getGeoLocation(ip: string): Promise<GeoLocation> {
  const normalizedIP = normalizeIP(ip);
  
  // Return empty for private IPs
  if (isPrivateIP(normalizedIP)) {
    return { ip: normalizedIP };
  }
  
  try {
    // Using free ip-api.com (limited to 45 requests per minute)
    // For production, use a paid service with higher limits
    const response = await fetch(`http://ip-api.com/json/${normalizedIP}?fields=status,country,countryCode,region,city,timezone,lat,lon,isp,proxy`);
    
    if (!response.ok) {
      throw new Error(`GeoIP lookup failed: ${response.status}`);
    }
    
    const data = await response.json() as {
      status: string;
      country?: string;
      countryCode?: string;
      region?: string;
      city?: string;
      timezone?: string;
      lat?: number;
      lon?: number;
      isp?: string;
      proxy?: boolean;
    };
    
    if (data.status === 'fail') {
      return { ip: normalizedIP };
    }
    
    return {
      ip: normalizedIP,
      country: data.country,
      countryCode: data.countryCode,
      region: data.region,
      city: data.city,
      timezone: data.timezone,
      latitude: data.lat,
      longitude: data.lon,
      isp: data.isp,
      isProxy: data.proxy,
    };
  } catch (error) {
    logger.warn('GeoIP lookup failed', {
      ip: normalizedIP,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return { ip: normalizedIP };
  }
}

/**
 * Get country code from IP (lightweight version)
 * @param ip - IP address
 * @returns Country code or null
 */
export async function getCountryCode(ip: string): Promise<string | null> {
  const geo = await getGeoLocation(ip);
  return geo.countryCode ?? null;
}

/**
 * Check if IP is from India
 * @param ip - IP address
 * @returns Whether IP is from India
 */
export async function isIndianIP(ip: string): Promise<boolean> {
  const countryCode = await getCountryCode(ip);
  return countryCode === 'IN';
}

/**
 * Extract client IP from request headers
 * Handles common proxy headers
 * @param headers - Request headers
 * @param socketAddress - Socket remote address
 * @returns Client IP
 */
export function extractClientIP(
  headers: Record<string, string | string[] | undefined>,
  socketAddress?: string
): string {
  // Check X-Forwarded-For (comma-separated, leftmost is original client)
  const forwarded = headers['x-forwarded-for'];
  if (forwarded) {
    const forwardedStr = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    if (forwardedStr) {
      const ips = forwardedStr.split(',').map(ip => ip.trim());
      const clientIP = ips[0];
      if (clientIP && isValidIP(normalizeIP(clientIP))) {
        return normalizeIP(clientIP);
      }
    }
  }
  
  // Check X-Real-IP (nginx)
  const realIP = headers['x-real-ip'];
  if (realIP) {
    const ip = Array.isArray(realIP) ? realIP[0] : realIP;
    if (ip && isValidIP(normalizeIP(ip))) {
      return normalizeIP(ip);
    }
  }
  
  // Check CF-Connecting-IP (Cloudflare)
  const cfIP = headers['cf-connecting-ip'];
  if (cfIP) {
    const ip = Array.isArray(cfIP) ? cfIP[0] : cfIP;
    if (ip && isValidIP(normalizeIP(ip))) {
      return normalizeIP(ip);
    }
  }
  
  // Fallback to socket address
  return normalizeIP(socketAddress ?? '127.0.0.1');
}