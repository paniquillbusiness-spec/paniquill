'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { cacheGet, cacheSet } = require('../lib/redis');

const SITE_PAGES = [
  { type: 'Tool', title: 'Anxiety Meter', subtitle: 'Check your current anxiety level & track monthly progress', url: '/free-tools/anxiety-meter', keywords: 'anxiety meter test score check calm' },
  { type: 'Tool', title: 'Mood Mirror', subtitle: 'Log daily moods and spot emotional patterns', url: '/free-tools/mood-mirror', keywords: 'mood mirror tracker feelings journal' },
  { type: 'Tool', title: 'Daily Reflection Prompts', subtitle: 'Guided therapist-crafted journaling prompts', url: '/free-tools/reflection-prompts', keywords: 'reflection prompts daily journal writing' },
  { type: 'Tool', title: 'Sample Journal Pages', subtitle: 'Peek inside the 90-day Anxiety Management Journal', url: '/free-tools/sample-pages', keywords: 'sample pages journal inside preview' },
  { type: 'Page', title: 'Journal Hub & AI Companion', subtitle: 'Your private calm workspace with 7-day free trial', url: '/journal-hub', keywords: 'hub companion ai chat trial calm' },
  { type: 'Page', title: 'Shop Paniquill', subtitle: 'Anxiety Management Journal, Care In A Box & Bundles', url: '/shop', keywords: 'shop buy journal care box bundle store' },
  { type: 'Page', title: 'Book Online Therapy', subtitle: 'Licensed therapists, live slots & 15-min discovery calls', url: '/therapy', keywords: 'therapy therapist book session counselling psychologist' },
  { type: 'Page', title: 'Membership Plans', subtitle: '7-day free trial & calm membership subscriptions', url: '/account/plan', keywords: 'plan subscription membership pricing trial' },
  { type: 'Page', title: 'Contact & Collaborations', subtitle: 'Order support, therapy help & partnership inquiries', url: '/contact', keywords: 'contact support email collaborate partner' },
  { type: 'Page', title: 'About Paniquill', subtitle: 'Our mission, story & clinical approach', url: '/about', keywords: 'about paniquill story mission team' },
];

const DB_SLUG_TO_UI = {
  'anxiety-management-journal': 'journal',
  'care-in-a-box': 'careinabox',
  'paniquill-bundle': 'bundle',
};

const POPULAR_SUGGESTIONS = [
  'Anxiety Management Journal',
  'Care In A Box',
  'Anxiety Meter',
  'Book Therapy',
  'Mood Mirror',
  'Membership Plans',
];

// ─── Public: ultra-fast unified search across DB (products, therapists, blogs) + pages ─
router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 60);
    if (q.length < 2) {
      return res.json({ hits: [], suggestions: POPULAR_SUGGESTIONS });
    }

    const cacheKey = `cache:search:${req.query.v === '2' ? 'v2:' : ''}${q.toLowerCase()}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const lower = q.toLowerCase();
    const pageHits = SITE_PAGES
      .filter((p) => `${p.title} ${p.subtitle} ${p.keywords}`.toLowerCase().includes(lower))
      .slice(0, 4)
      .map(({ type, title, subtitle, url }) => ({ type, title, subtitle, url }));

    const [products, posts, therapists] = await Promise.all([
      prisma.product.findMany({
        where: {
          active: true,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { tagline: { contains: q, mode: 'insensitive' } },
            { category: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 6,
        select: { name: true, tagline: true, slug: true, pricePaise: true },
      }),
      prisma.blogPost.findMany({
        where: {
          status: 'published',
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { excerpt: { contains: q, mode: 'insensitive' } },
            { category: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 5,
        select: { title: true, category: true, slug: true },
      }),
      prisma.therapist.findMany({
        where: {
          active: true,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { credentials: { contains: q, mode: 'insensitive' } },
            { designation: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 5,
        select: { name: true, credentials: true, designation: true, slug: true },
      }),
    ]);

    const hits = [
      ...products.map((p) => ({ type: 'Shop', title: p.name, subtitle: p.tagline || `₹${Math.round((p.pricePaise || 0) / 100)}`, url: `/shop/${DB_SLUG_TO_UI[p.slug] || p.slug}` })),
      ...therapists.map((t) => ({ type: 'Therapist', title: t.name, subtitle: t.designation || t.credentials, url: `/therapy/${t.slug}` })),
      ...posts.map((b) => ({ type: 'Blog', title: b.title, subtitle: b.category, url: `/blog/${b.slug}` })),
      ...pageHits,
    ];

    // Return array-compatible or object? Keep `hits` array with `suggestions` attached when client asks `v=2`, or clean array for backwards-compat!
    const payload = req.query.v === '2' ? { hits, suggestions: POPULAR_SUGGESTIONS } : hits;
    await cacheSet(cacheKey, payload, 60);
    res.json(payload);
  } catch (err) { next(err); }
});

module.exports = router;
