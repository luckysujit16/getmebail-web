/**
 * Indian mobile numbers are stored as +91XXXXXXXXXX.
 * Accepts "98765 43210", "09876543210", "919876543210" or "+91 98765-43210". Returns null if it isn't a valid mobile number.
 */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+91")) d = d.slice(3);
  else if (d.startsWith("+")) return null;
  else if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

/** Ways the same number may already be saved (older rows were saved without +91). */
export function phoneVariants(normalized: string): string[] {
  const ten = normalized.slice(3);
  return [normalized, ten, `91${ten}`, `0${ten}`];
}
