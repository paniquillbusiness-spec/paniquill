// Central place for site-wide settings.
export const SITE = {
  name: 'Paniquill',
  // Two different emails appear in the designs (hello@paniquill.com and this one). Confirm the final one.
  email: 'paniquill76@gmail.com',
  phone: '+91 xxxxxxxxxx', // TODO: add the real number
  apiBase: '/api', // proxied to the backend (see proxy.conf.json and nginx.conf)
};

export function rupees(paise: number): string {
  return '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/** True when the original price (MRP) is higher than the selling price. */
export function hasDiscount(mrpPaise: number, pricePaise: number): boolean {
  return mrpPaise > pricePaise;
}
