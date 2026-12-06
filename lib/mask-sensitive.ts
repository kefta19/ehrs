/**
 * Helpers for masking sensitive bidder PII by default and safely escaping CSV cells.
 * Authorized auction owners and administrators can reveal unmasked values intentionally.
 */

export function maskNationalId(value?: string | null): string {
  const clean = value?.trim();
  if (!clean) return "—";
  if (clean.length <= 4) return "•".repeat(clean.length);
  const visible = clean.slice(-4);
  const prefix = clean.length > 8 ? `${clean.slice(0, 2)}-` : "";
  return `${prefix}${"•".repeat(Math.max(4, clean.length - visible.length - prefix.length))}${visible}`;
}

export function maskPhone(value?: string | null): string {
  const clean = value?.trim();
  if (!clean) return "—";
  if (clean.length <= 4) return "•".repeat(clean.length);
  const head = clean.startsWith("+") ? clean.slice(0, 4) : clean.slice(0, 2);
  const tail = clean.slice(-2);
  const maskedLen = Math.max(4, clean.length - head.length - tail.length);
  return `${head} ${"•".repeat(maskedLen)}${tail}`;
}

export function maskEmail(value?: string | null): string {
  const clean = value?.trim();
  if (!clean) return "—";
  const atIndex = clean.indexOf("@");
  if (atIndex <= 1) return clean;
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex);
  if (local.length <= 2) return `${local[0]}•${domain}`;
  return `${local[0]}${"•".repeat(Math.min(5, local.length - 2))}${local.slice(-1)}${domain}`;
}

export function maskAddress(parts: {
  specificAddress?: string | null;
  woreda?: string | null;
  subCity?: string | null;
  city?: string | null;
  region?: string | null;
}): string {
  const publicArea = [parts.city, parts.region].filter(Boolean).join(", ");
  const hasDetail = Boolean(parts.specificAddress || parts.woreda || parts.subCity);
  if (!publicArea && !hasDetail) return "—";
  if (!hasDetail) return publicArea;
  return publicArea ? `••••••, ${publicArea}` : "•••••• (Protected)";
}

export function maskBankAccount(value?: string | null): string {
  const clean = value?.trim();
  if (!clean) return "—";
  if (clean.length <= 4) return "•".repeat(clean.length);
  return `${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

/**
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR) and quotes RFC 4180 CSV cells.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
