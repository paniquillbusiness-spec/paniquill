export const SITE = {
  name: 'Paniquill',
  email: 'paniquill76@gmail.com',
  phone: '+91 xxxxxxxxxx',
  phoneRaw: '+91xxxxxxxxxx',
  hasPhone: false,
  socialLinks: [],
  hasSocial: false,
  helpline: { name: '', number: '' },
  apiBase: '/api',
};

export function rupees(paise) {
  if (typeof paise !== 'number') return '₹0';
  return '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function hasDiscount(mrpPaise, pricePaise) {
  return mrpPaise > pricePaise;
}

export function productImage(p) {
  if (p && p.images && p.images.length) {
    return Array.isArray(p.images) ? p.images[0] : p.images;
  }
  if (p && p.slug && p.slug.includes('box')) return '/images/home/care-box.webp';
  return '/images/home/journal.webp';
}

