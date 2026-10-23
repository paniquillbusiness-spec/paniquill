/** Countries the owner can switch on for shipping (Admin > Settings). Only India is on at launch. */
export const COUNTRIES: { code: string; name: string }[] = [
  { code: 'IN', name: 'India' }, { code: 'AE', name: 'United Arab Emirates' }, { code: 'AU', name: 'Australia' }, { code: 'BD', name: 'Bangladesh' },
  { code: 'CA', name: 'Canada' }, { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'IE', name: 'Ireland' }, { code: 'LK', name: 'Sri Lanka' }, { code: 'MY', name: 'Malaysia' }, { code: 'NL', name: 'Netherlands' },
  { code: 'NP', name: 'Nepal' }, { code: 'NZ', name: 'New Zealand' }, { code: 'OM', name: 'Oman' }, { code: 'QA', name: 'Qatar' },
  { code: 'SA', name: 'Saudi Arabia' }, { code: 'SG', name: 'Singapore' }, { code: 'US', name: 'United States' },
];
export const COUNTRY_CODES = COUNTRIES.map((c) => c.code);

/** India uses 6-digit pincodes; elsewhere we accept any 2-10 letters, digits, spaces or dashes. */
export function postcodeOk(country: string, code: string): boolean {
  return country === 'IN' ? /^[1-9][0-9]{5}$/.test(code) : /^[A-Za-z0-9 -]{2,10}$/.test(code);
}
