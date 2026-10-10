export function normalizePhoneNumber(phone: string): string {
  if (!phone) return '';
  // Remove non-digit characters except leading +
  let cleaned = phone.replace(/[^\d+]/g, '');
  
  // Handle Indian phone numbers
  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.substring(3);
  } else if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = cleaned.substring(2);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = cleaned.substring(1);
  }

  // Ensure 10 digits for standard Indian phone
  return cleaned;
}

export function formatForWhatsApp(phone: string): string {
  const normalized = normalizePhoneNumber(phone);
  if (normalized.length === 10) {
    return `91${normalized}`;
  }
  return normalized;
}

export function isValidIndianPhone(phone: string): boolean {
  const normalized = normalizePhoneNumber(phone);
  return /^[6-9]\d{9}$/.test(normalized);
}
