/** The prize as typed, or null when it says there is none: "0", "₹0", "Nil", "No", "-". */
export function realPrize(raw: string | number | null | undefined): string | null {
  const text = String(raw ?? '').trim();
  return !text || /^((₹|rs\.?)?\s*0+(\.0+)?|free|nil|none|no( prizes?)?|n\/?a|-+)$/i.test(text) ? null : text;
}

/** For the website: "Prizes worth ₹5000", or "Prizes: Certificates" when it is not an amount. */
export function prizeText(raw: string | number | null | undefined): string | null {
  const text = realPrize(raw);
  if (!text) return null;
  if (/^\d/.test(text)) return `Prizes worth ₹${text}`;
  return /^(₹|rs\b)/i.test(text) ? `Prizes worth ${text}` : `Prizes: ${text}`;
}
