export function sanitizeSafeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildWhatsappConciergeUrl(
  phoneDigits: string,
  message: string
): string {
  const cleanDigits = phoneDigits.replace(/[^\d]/g, '') || '966500000000';
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

/**
 * Validates and normalizes a Shopify store domain (e.g., "al-madar.myshopify.com").
 * Rejects unsafe schemes, credentials, loopback addresses, and private network IPs.
 */
export function normalizeSafeShopifyDomain(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 200) return null;
  if (/[\s@\\]/.test(trimmed)) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) return null;

    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '0.0.0.0' ||
      host === '[::1]'
    ) {
      return null;
    }

    return host;
  } catch {
    return null;
  }
}
