// One search for people lists (CRMs, Participants, admin lists): matches what
// was typed against names/emails/etc. as text, and - when it looks like a phone
// number - against phone numbers by their digits, so "+65 9123 4567",
// "91234567" and "9123-4567" all find the same contact however it was stored
// (with or without the country code, spaces, dashes or a leading 0).

const digitsOf = (value: unknown): string => String(value ?? "").replace(/\D/g, "");

/** Fewest digits that count as a phone search; below this it's only text. */
const MIN_PHONE_DIGITS = 3;

/**
 * @param query  what the user typed
 * @param fields text fields to match anywhere (name, email, company, ...)
 * @param phones phone-like fields (phone, WhatsApp), compared by digits
 */
export function matchesContactQuery(
  query: string,
  fields: unknown[],
  phones: unknown[] = [],
): boolean {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return true;

  // Plain text match first - also finds a number typed exactly as stored.
  const allText = [...fields, ...phones];
  if (allText.some((f) => f != null && String(f).toLowerCase().includes(q))) {
    return true;
  }

  // Phone search: only when the box holds just digits and number punctuation.
  if (!/^[\d\s+()\-.]+$/.test(q)) return false;
  const typed = digitsOf(q);
  if (typed.length < MIN_PHONE_DIGITS) return false;
  // "0912..." as typed nationally also matches the stored "+65912...".
  const candidates = [typed, typed.replace(/^0+/, "")].filter(
    (c) => c.length >= MIN_PHONE_DIGITS,
  );
  return phones.some((p) => {
    const stored = digitsOf(p);
    return !!stored && candidates.some((c) => stored.includes(c));
  });
}
