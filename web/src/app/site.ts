// Central place for site-wide settings. Items marked OWNER are decisions Tejaswini still has to make.
const phone = '+91 xxxxxxxxxx'; // OWNER: real phone number (shown in footer and contact page)
const socialLinks: { name: string; url: string }[] = [
  // OWNER: add the real social pages, for example { name: 'Instagram', url: 'https://instagram.com/yourhandle' }
];

export const SITE = {
  name: 'Paniquill',
  email: 'paniquill76@gmail.com', // OWNER: confirm the final public contact email
  phone,
  phoneRaw: phone.replace(/[^+\d]/g, ''),
  hasPhone: /\d{6,}/.test(phone.replace(/\s/g, '')),
  socialLinks,
  hasSocial: socialLinks.length > 0,
  // OWNER: confirm the current India helpline numbers before launch. The number in the Figma sample is NOT real.
  helpline: { name: '', number: '' },
  apiBase: '/api', // proxied to the backend (see proxy.conf.json and nginx.conf)
};

export function rupees(paise: number): string {
  return '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/** True when the original price (MRP) is higher than the selling price. */
export function hasDiscount(mrpPaise: number, pricePaise: number): boolean {
  return mrpPaise > pricePaise;
}

/** Product photos until real ones are uploaded through the admin (product.images). */
export function productImage(p: { slug: string; images?: string[] }): string {
  if (p.images?.length) return p.images[0];
  if (p.slug.includes('box')) return '/images/home/care-box.webp';
  return '/images/home/journal.webp';
}
