// Phone number helpers for the first-sign-in phone check. Pure (unit-tested in tests/phone.test.mjs).

export type Country = { code: string; dial: string; name: string };

/** Countries offered first; most users are in Australia or Korea. */
export const COUNTRIES: Country[] = [
  { code: "AU", dial: "61", name: "Australia" },
  { code: "KR", dial: "82", name: "대한민국 Korea" },
  { code: "NZ", dial: "64", name: "New Zealand" },
  { code: "JP", dial: "81", name: "日本 Japan" },
  { code: "GB", dial: "44", name: "United Kingdom" },
  { code: "US", dial: "1", name: "United States" },
];

/**
 * Turns what the user typed into E.164 ("+61412345678"). Drops spaces/dashes and the national
 * leading 0 (04xx → 4xx, 010 → 10). Returns null when the number can't be a mobile number.
 */
export function toE164(dial: string, input: string): string | null {
  const raw = input.trim();
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (raw.startsWith("+")) {
    // Full international number typed by the user.
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.startsWith(dial) && digits.length > dial.length + 7) digits = digits.slice(dial.length);
  digits = digits.replace(/^0+/, "");
  if (dial === "61" && !/^4\d{8}$/.test(digits)) return null; // AU mobile: 04xx xxx xxx
  if (dial === "82" && !/^1[016789]\d{7,8}$/.test(digits)) return null; // KR mobile: 010-xxxx-xxxx
  if (digits.length < 6 || digits.length + dial.length > 15) return null;
  return `+${dial}${digits}`;
}

/** "+61412345678" → "+61 412 ••• 678" for on-screen confirmation. */
export function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  const known = COUNTRIES.map((c) => c.dial).sort((x, y) => y.length - x.length).find((d) => digits.startsWith(d));
  const cc = known ?? digits.slice(0, 2);
  const rest = digits.slice(cc.length);
  if (rest.length <= 6) return `+${cc} ${rest}`;
  return `+${cc} ${rest.slice(0, 3)} ••• ${rest.slice(-3)}`;
}
