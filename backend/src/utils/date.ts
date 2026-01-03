/**
 * Date Utilities
 * Date formatting, calculation, and timezone helpers
 */

/**
 * Format a date to ISO string without milliseconds
 * @param date - Date to format
 * @returns ISO formatted string
 */
export function formatISO(date: Date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Format a date to YYYY-MM-DD
 * @param date - Date to format
 * @returns Formatted date string
 */
export function formatDate(date: Date = new Date()): string {
  const isoString = date.toISOString();
  return isoString.split('T')[0] ?? isoString.slice(0, 10);
}

/**
 * Format a date to human-readable string
 * @param date - Date to format
 * @param locale - Locale for formatting (default: en-IN)
 * @returns Human-readable date string
 */
export function formatHumanDate(date: Date, locale = 'en-IN'): string {
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Format a date with time
 * @param date - Date to format
 * @param locale - Locale for formatting
 * @returns Human-readable date-time string
 */
export function formatDateTime(date: Date, locale = 'en-IN'): string {
  return date.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ==========================================
// IST Timezone Functions (Indian Standard Time)
// ==========================================

/**
 * IST timezone offset in minutes (UTC+5:30)
 */
export const IST_OFFSET_MINUTES = 330;

/**
 * Convert a date to IST timezone
 * @param date - Date to convert
 * @returns Date in IST timezone
 */
export function toIST(date: Date = new Date()): Date {
  return new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
}

/**
 * Format date in IST with human-readable format (dd-mm-yyyy)
 * @param date - Date to format
 * @returns Formatted date string in dd-mm-yyyy format
 */
export function formatISTDate(date: Date = new Date()): string {
  const istDate = toIST(date);
  const day = istDate.getDate().toString().padStart(2, '0');
  const month = (istDate.getMonth() + 1).toString().padStart(2, '0');
  const year = istDate.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Format date and time in IST with human-readable format (dd-mm-yyyy, hour:min:sec:milliseconds)
 * @param date - Date to format
 * @returns Formatted date-time string
 */
export function formatISTDateTime(date: Date = new Date()): string {
  const istDate = toIST(date);
  const day = istDate.getDate().toString().padStart(2, '0');
  const month = (istDate.getMonth() + 1).toString().padStart(2, '0');
  const year = istDate.getFullYear();
  const hours = istDate.getHours().toString().padStart(2, '0');
  const minutes = istDate.getMinutes().toString().padStart(2, '0');
  const seconds = istDate.getSeconds().toString().padStart(2, '0');
  const milliseconds = istDate.getMilliseconds().toString().padStart(3, '0');
  return `${day}-${month}-${year}, ${hours}:${minutes}:${seconds}:${milliseconds}`;
}

/**
 * Get current IST date and time
 * @returns Current IST date-time string
 */
export function getCurrentISTDateTime(): string {
  return formatISTDateTime();
}

/**
 * Parse IST date string back to Date object
 * @param istDateString - Date string in dd-mm-yyyy format
 * @returns Date object in UTC
 */
export function parseISTDate(istDateString: string): Date {
  const parts = istDateString.split('-');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error('Invalid date format. Expected dd-mm-yyyy');
  }
  
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const year = parseInt(parts[2], 10);
  
  if (isNaN(day) || isNaN(month) || isNaN(year)) {
    throw new Error('Invalid date components');
  }
  
  const utcDate = new Date(year, month - 1, day);
  return new Date(utcDate.getTime() - IST_OFFSET_MINUTES * 60 * 1000);
}

/**
 * Add days to a date
 * @param date - Starting date
 * @param days - Number of days to add
 * @returns New date
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Add months to a date
 * @param date - Starting date
 * @param months - Number of months to add
 * @returns New date
 */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

/**
 * Add hours to a date
 * @param date - Starting date
 * @param hours - Number of hours to add
 * @returns New date
 */
export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

/**
 * Add minutes to a date
 * @param date - Starting date
 * @param minutes - Number of minutes to add
 * @returns New date
 */
export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

/**
 * Calculate time remaining until a date
 * @param endDate - Target end date
 * @returns Object with days, hours, minutes, seconds
 */
export function calculateTimeRemaining(endDate: Date): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
  totalMs: number;
} {
  const now = new Date();
  const diff = endDate.getTime() - now.getTime();
  
  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
      totalMs: 0,
    };
  }
  
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
    minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
    seconds: Math.floor((diff % (1000 * 60)) / 1000),
    isExpired: false,
    totalMs: diff,
  };
}

/**
 * Check if date is before another date
 * @param date - Date to check
 * @param compareDate - Date to compare against
 * @returns Whether date is before compareDate
 */
export function isBefore(date: Date, compareDate: Date): boolean {
  return date.getTime() < compareDate.getTime();
}

/**
 * Check if date is after another date
 * @param date - Date to check
 * @param compareDate - Date to compare against
 * @returns Whether date is after compareDate
 */
export function isAfter(date: Date, compareDate: Date): boolean {
  return date.getTime() > compareDate.getTime();
}

/**
 * Check if a date is today
 * @param date - Date to check
 * @returns Whether date is today
 */
export function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/**
 * Check if date falls on a weekend
 * @param date - Date to check
 * @returns Whether date is a weekend
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6; // Sunday = 0, Saturday = 6
}

/**
 * Check if current time is within working hours
 * @param date - Date to check (default: now)
 * @param startHour - Work start hour (default: 9)
 * @param endHour - Work end hour (default: 18)
 * @returns Whether within working hours
 */
export function isWorkingHours(
  date: Date = new Date(),
  startHour = 9,
  endHour = 18
): boolean {
  const hour = date.getHours();
  const day = date.getDay();
  
  // Exclude weekends
  if (day === 0 || day === 6) {
    return false;
  }
  
  return hour >= startHour && hour < endHour;
}

/**
 * Get start of day
 * @param date - Date to get start of
 * @returns Start of day (00:00:00.000)
 */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Get end of day
 * @param date - Date to get end of
 * @returns End of day (23:59:59.999)
 */
export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * Get start of month
 * @param date - Date to get start of
 * @returns First day of month at 00:00:00.000
 */
export function startOfMonth(date: Date): Date {
  const result = new Date(date);
  result.setDate(1);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Get end of month
 * @param date - Date to get end of
 * @returns Last day of month at 23:59:59.999
 */
export function endOfMonth(date: Date): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + 1);
  result.setDate(0);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * Calculate difference between two dates in days
 * @param date1 - First date
 * @param date2 - Second date
 * @returns Difference in days
 */
export function diffInDays(date1: Date, date2: Date): number {
  const diff = Math.abs(date1.getTime() - date2.getTime());
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

/**
 * Get relative time string (e.g., "2 hours ago")
 * @param date - Date to get relative time for
 * @returns Relative time string
 */
export function getRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const absDiff = Math.abs(diff);
  
  const seconds = Math.floor(absDiff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);
  
  const suffix = diff >= 0 ? 'ago' : 'from now';
  
  if (years > 0) return `${years} year${years > 1 ? 's' : ''} ${suffix}`;
  if (months > 0) return `${months} month${months > 1 ? 's' : ''} ${suffix}`;
  if (days > 0) return `${days} day${days > 1 ? 's' : ''} ${suffix}`;
  if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ${suffix}`;
  if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ${suffix}`;
  if (seconds > 0) return `${seconds} second${seconds > 1 ? 's' : ''} ${suffix}`;
  
  return 'just now';
}

/**
 * Parse ISO date string to Date
 * @param dateString - ISO date string
 * @returns Parsed Date or null if invalid
 */
export function parseDate(dateString: string): Date | null {
  const parsed = new Date(dateString);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Convert date to specific timezone
 * @param date - Date to convert
 * @param timezone - IANA timezone (e.g., 'Asia/Kolkata')
 * @returns Formatted date string in timezone
 */
export function toTimezone(date: Date, timezone: string): string {
  return date.toLocaleString('en-US', { timeZone: timezone });
}

/**
 * Get current date in IST (India Standard Time)
 * @returns Date string in IST
 */
export function getCurrentIST(): string {
  return new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}
