/**
 * Cryptography Utilities
 * Secure random generation and encryption helpers
 */

import crypto from 'crypto';

// Encryption constants
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const KEY_LENGTH = 32;

/**
 * Generate a cryptographically secure OTP
 * @param length - Length of OTP (default: 6)
 * @returns Numeric OTP string
 */
export function generateOTP(length = 6): string {
  const digits = '0123456789';
  let otp = '';
  
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    otp += digits[bytes[i]! % 10];
  }
  
  return otp;
}

/**
 * Generate a secure API key with prefix
 * @param prefix - Key prefix (e.g., 'sk_' for secret key)
 * @returns Prefixed API key
 */
export function generateAPIKey(prefix = 'sk_'): string {
  const randomBytes = crypto.randomBytes(32).toString('hex');
  return `${prefix}${randomBytes}`;
}

/**
 * Generate a secure random ID
 * @param length - Length of ID in bytes (default: 16, results in 32 hex chars)
 * @returns Hex string ID
 */
export function generateSecureId(length = 16): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Generate a URL-safe random token
 * @param length - Length in bytes
 * @returns Base64url encoded token
 */
export function generateToken(length = 32): string {
  return crypto.randomBytes(length).toString('base64url');
}

/**
 * Hash a string using SHA-256
 * @param data - Data to hash
 * @returns Hex string hash
 */
export function sha256(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Hash a string using SHA-512
 * @param data - Data to hash
 * @returns Hex string hash
 */
export function sha512(data: string): string {
  return crypto.createHash('sha512').update(data).digest('hex');
}

/**
 * Create HMAC signature
 * @param data - Data to sign
 * @param secret - Secret key
 * @param algorithm - Hash algorithm (default: sha256)
 * @returns Hex string signature
 */
export function createHmac(
  data: string,
  secret: string,
  algorithm: 'sha256' | 'sha512' = 'sha256'
): string {
  return crypto.createHmac(algorithm, secret).update(data).digest('hex');
}

/**
 * Verify HMAC signature using timing-safe comparison
 * @param data - Original data
 * @param signature - Signature to verify
 * @param secret - Secret key
 * @param algorithm - Hash algorithm
 * @returns Whether signature is valid
 */
export function verifyHmac(
  data: string,
  signature: string,
  secret: string,
  algorithm: 'sha256' | 'sha512' = 'sha256'
): boolean {
  const expected = createHmac(data, secret, algorithm);
  
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expected, 'hex')
    );
  } catch {
    return false;
  }
}

/**
 * Derive encryption key from password using PBKDF2
 * @param password - Password to derive from
 * @param salt - Salt (generate with crypto.randomBytes if new)
 * @returns Derived key buffer
 */
function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, 100000, KEY_LENGTH, 'sha512');
}

/**
 * Encrypt text using AES-256-GCM
 * @param text - Plain text to encrypt
 * @param password - Encryption password
 * @returns Encrypted string (salt:iv:authTag:ciphertext in hex)
 */
export function encryptText(text: string, password: string): string {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveKey(password, salt);
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return `${salt.toString('hex')}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt text encrypted with encryptText
 * @param encryptedData - Encrypted string from encryptText
 * @param password - Encryption password
 * @returns Decrypted plain text
 */
export function decryptText(encryptedData: string, password: string): string {
  const parts = encryptedData.split(':');
  if (parts.length !== 4) {
    throw new Error('Invalid encrypted data format');
  }
  
  const saltHex = parts[0]!;
  const ivHex = parts[1]!;
  const authTagHex = parts[2]!;
  const ciphertext = parts[3]!;
  
  const salt = Buffer.from(saltHex, 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const key = deriveKey(password, salt);
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  const decrypted = decipher.update(ciphertext, 'hex', 'utf8') + decipher.final('utf8');
  
  return decrypted;
}

/**
 * Generate a short unique code (for coupons, referrals, etc.)
 * @param length - Length of code
 * @param charset - Character set to use
 * @returns Random code
 */
export function generateShortCode(
  length = 8,
  charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  
  for (let i = 0; i < length; i++) {
    code += charset[bytes[i]! % charset.length];
  }
  
  return code;
}

/**
 * Compare two strings in constant time
 * Prevents timing attacks
 * @param a - First string
 * @param b - Second string
 * @returns Whether strings are equal
 */
export function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  try {
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
}
