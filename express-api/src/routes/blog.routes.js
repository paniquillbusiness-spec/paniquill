'use strict';
const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const prisma = require('../prisma');
const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { slugify, paginate } = require('../lib/utils');
const { cacheGet, cacheSet, cacheDelPrefix } = require('../lib/redis');

const DATA_DIR = path.resolve(__dirname, '../../data');
const BLOGS_FILE = path.join(DATA_DIR, 'blogs.json');

const PRIMARY_CATEGORIES = [
  'Anxiety & Overthinking',
  'Self-Love',
  'Mindfulness',
  'Healing & Growth',
  'Relationships',
  'Productivity',
  'Stories',
];

const SEED_POSTS = [
  {
    id: 'blog-1',
    title: 'How to Quiet Overthinking at Night',
    slug: 'how-to-quiet-overthinking-at-night',
    category: 'Anxiety & Overthinking',
    excerpt: 'Simple, science-backed ways to calm your mind, release the noise, and finally get the rest you deserve.',
    coverImage: '/images/blog/ui/post-1-featured-night.jpg',
    coverAlt: 'Woman sitting quietly on a couch at night',
    authorName: 'Paniquill Team',
    readMinutes: 6,
    publishedAt: '2025-06-22T08:00:00.000Z',
    bodyMarkdown:
      '## Why Nighttime Amplifies Overthinking\n\nWhen the world goes quiet, the mind often turns up the volume. Without daytime distractions, unprocessed worries surface.\n\n### 1. Perform a Brain Dump Before Bed\nWrite down every lingering thought in your journal 30 minutes before sleep so your mind knows it does not have to hold onto them overnight.\n\n### 2. The 4-7-8 Physiological Sigh\nSlow exhalations activate your parasympathetic nervous system, signaling safety to your body.\n\n### 3. Name the Story\nGently remind yourself: *Thoughts are mental events, not emergencies.*',
  },
  {
    id: 'blog-2',
    title: '15 Gentle Reminders for Hard Days',
    slug: '15-gentle-reminders-for-hard-days',
    category: 'Self-Love',
    excerpt: 'Compassionate truths to hold onto when your energy is low and everything feels heavy.',
    coverImage: '/images/blog/ui/post-2-reminders.png',
    coverAlt: 'One small positive thought in the morning sign with glasses',
    authorName: 'Paniquill Team',
    readMinutes: 6,
    publishedAt: '2025-06-22T12:00:00.000Z',
    bodyMarkdown:
      '## Gentle Reminders When You Feel Overwhelmed\n\n1. You do not have to earn your rest.\n2. Feeling exhausted does not mean you are failing.\n3. Small steps still move you forward.\n4. You are allowed to take up space and ask for support.\n5. Today’s heaviness is not permanent.',
  },
  {
    id: 'blog-3',
    title: 'The Power of Slowing Down',
    slug: 'the-power-of-slowing-down',
    category: 'Mindfulness',
    excerpt: 'How stepping out of constant urgency restores emotional clarity and nervous system balance.',
    coverImage: '/images/blog/ui/post-3-slow-down.png',
    coverAlt: 'Notebook saying Slow Down & Enjoy Life next to a cup of coffee',
    authorName: 'Paniquill Team',
    readMinutes: 5,
    publishedAt: '2025-06-25T12:00:00.000Z',
    bodyMarkdown:
      '## Stepping Out of Urgency Culture\n\nUrgency tricks us into treating every moment like a crisis. When we intentionally slow our pace—sipping tea without a screen, pausing for three breaths, or writing one honest paragraph—we return home to ourselves.',
  },
  {
    id: 'blog-4',
    title: 'What Overthinking Is Trying to Tell You',
    slug: 'what-overthinking-is-trying-to-tell-you',
    category: 'Anxiety & Overthinking',
    excerpt: 'Overthinking is often a protective part of you trying to create certainty in an uncertain world.',
    coverImage: '/images/blog/ui/post-4-what-to-know.png',
    coverAlt: 'Chalkboard reading What You Need To Know',
    authorName: 'Paniquill Team',
    readMinutes: 7,
    publishedAt: '2025-07-10T12:00:00.000Z',
    bodyMarkdown:
      '## Listening Beneath the Loop\n\nInstead of fighting your racing thoughts, ask gently: *What is this part of me afraid might happen?* Naming the underlying need transforms rumination into self-understanding.',
  },
  {
    id: 'blog-5',
    title: 'Healing Is Not Linear: And That’s Okay',
    slug: 'healing-is-not-linear-and-thats-okay',
    category: 'Healing & Growth',
    excerpt: 'Why setbacks are a natural part of emotional growth rather than proof that you are back at square one.',
    coverImage: '/images/blog/ui/post-5-not-linear.png',
    coverAlt: 'Supportive group smiling and talking together',
    authorName: 'Paniquill Team',
    readMinutes: 7,
    publishedAt: '2025-07-15T12:00:00.000Z',
    bodyMarkdown:
      '## The Spiral of Growth\n\nHealing looks less like a straight staircase and more like a spiral. Even when you revisit familiar emotions, you meet them with deeper awareness and kinder tools than before.',
  },
  {
    id: 'blog-6',
    title: 'How to Set Boundaries Without Guilt',
    slug: 'how-to-set-boundaries-without-guilt',
    category: 'Relationships',
    excerpt: 'Practical scripts and mindset shifts for protecting your peace while staying connected to the people you love.',
    coverImage: '/images/blog/ui/post-6-boundaries.png',
    coverAlt: 'Two women having a supportive conversation on a couch',
    authorName: 'Paniquill Team',
    readMinutes: 5,
    publishedAt: '2025-07-20T12:00:00.000Z',
    bodyMarkdown:
      '## Boundaries Are Bridges, Not Walls\n\nA clear boundary protects the relationship from quiet resentment. Start small: *I want to give this my full attention, so let’s talk tomorrow afternoon.*',
  },
  {
    id: 'blog-7',
    title: 'A Letter to You on the Hard Days',
    slug: 'a-letter-to-you-on-the-hard-days',
    category: 'Stories',
    excerpt: 'A quiet note for the moments when you feel like you are carrying too much all by yourself.',
    coverImage: '/images/blog/ui/post-7-letter.png',
    coverAlt: 'Handwritten letter beside a warm cup of tea',
    authorName: 'Paniquill Team',
    readMinutes: 4,
    publishedAt: '2025-08-10T12:00:00.000Z',
    bodyMarkdown:
      '## Dear Reader,\n\nIf today feels heavier than usual, let this page be a place where you do not have to pretend. Breathe. Let your shoulders drop an inch. You are not alone in this.',
  },
  {
    id: 'blog-8',
    title: '20 Journal Prompts for Anxiety Relief',
    slug: '20-journal-prompts-for-anxiety-relief',
    category: 'Journal Prompts',
    excerpt: 'Twenty grounding questions to help you untangle anxious thoughts and return to the present moment.',
    coverImage: '/images/blog/ui/post-8-prompts.png',
    coverAlt: 'Woman with hands resting peacefully over her heart',
    authorName: 'Paniquill Team',
    readMinutes: 8,
    publishedAt: '2025-08-18T12:00:00.000Z',
    bodyMarkdown:
      '## 20 Grounding Prompts\n\n1. What is the loudest thought in my mind right now?\n2. What is one thing within my control today?\n3. What would I say to a dear friend feeling this exact way?',
  },
  {
    id: 'blog-9',
    title: 'How Journaling Can Rewire Your Mind',
    slug: 'how-journaling-can-rewire-your-mind',
    category: 'Tools & Tips',
    excerpt: 'The neuroscience of expressive writing and how daily reflection builds calmer neural pathways.',
    coverImage: '/images/blog/ui/post-9-rewire.png',
    coverAlt: 'Person writing in a journal outdoors on green grass',
    authorName: 'Paniquill Team',
    readMinutes: 6,
    publishedAt: '2025-08-25T12:00:00.000Z',
    bodyMarkdown:
      '## Expressive Writing & Neuroplasticity\n\nPutting feelings into words—affect labeling—reduces amygdala reactivity and engages the prefrontal cortex, helping your brain process stress with greater resilience.',
  },
  {
    id: 'blog-10',
    title: 'Mindful Productivity Without Burnout',
    slug: 'mindful-productivity-without-burnout',
    category: 'Productivity',
    excerpt: 'How to align your daily tasks with your energy levels instead of forcing relentless output.',
    coverImage: '/images/blog/ui/post-3-slow-down.png',
    coverAlt: 'Notebook and coffee cup on warm desk',
    authorName: 'Paniquill Team',
    readMinutes: 5,
    publishedAt: '2025-09-02T12:00:00.000Z',
    bodyMarkdown:
      '## Gentle Focus\n\nTrue productivity honors your human rhythms. Choose three meaningful intentions each morning and release the rest.',
  },
  {
    id: 'blog-11',
    title: 'Practicing Self-Compassion When You Make Mistakes',
    slug: 'practicing-self-compassion-when-you-make-mistakes',
    category: 'Self-Love',
    excerpt: 'Replacing harsh inner criticism with a voice that actually helps you learn and heal.',
    coverImage: '/images/blog/ui/post-2-reminders.png',
    coverAlt: 'Positive morning thought sign',
    authorName: 'Paniquill Team',
    readMinutes: 6,
    publishedAt: '2025-09-08T12:00:00.000Z',
    bodyMarkdown:
      '## Softening the Inner Critic\n\nSelf-compassion is not making excuses—it is offering yourself the safety required to grow honestly.',
  },
  {
    id: 'blog-12',
    title: 'Building Daily Rituals That Anchor Your Nervous System',
    slug: 'building-daily-rituals-that-anchor-your-nervous-system',
    category: 'Healing & Growth',
    excerpt: 'Tiny morning and evening anchors that create a sense of safety even during busy weeks.',
    coverImage: '/images/blog/ui/post-5-not-linear.png',
    coverAlt: 'People connecting in a warm setting',
    authorName: 'Paniquill Team',
    readMinutes: 7,
    publishedAt: '2025-09-14T12:00:00.000Z',
    bodyMarkdown:
      '## Small Anchors, Deep Calm\n\nFive minutes of morning sunlight and three lines of evening gratitude can steadily reshape how your body meets stress.',
  },
];

function sanitizeRichHtml(rawHtml) {
  return sanitizeHtml(rawHtml || '', {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      'img', 'h1', 'h2', 'h3', 'h4', 'span', 'u', 's', 'figure', 'figcaption',
    ]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'width', 'height', 'style'],
      a: ['href', 'target', 'rel'],
      span: ['style'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  });
}

function renderContent(bodyHtml, bodyMarkdown) {
  if (bodyHtml && String(bodyHtml).trim()) {
    return sanitizeRichHtml(String(bodyHtml));
  }
  return sanitizeRichHtml(marked.parse(bodyMarkdown || ''));
}

function estimateReadTime(text) {
  const plain = String(text || '').replace(/<[^>]+>/g, ' ').trim();
  const words = plain ? plain.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

let seededCheckDone = false;
async function ensureSeedPosts() {
  if (seededCheckDone) return;
  try {
    const count = await prisma.blogPost.count();
    if (count === 0) {
      for (const p of SEED_POSTS) {
        const html = renderContent(null, p.bodyMarkdown);
        await prisma.blogPost.upsert({
          where: { slug: p.slug },
          update: {},
          create: {
            title: p.title,
            slug: p.slug,
            category: p.category,
            excerpt: p.excerpt,
            body: p.bodyMarkdown,
            bodyHtml: html,
            coverImage: p.coverImage,
            coverAlt: p.coverAlt,
            authorName: p.authorName,
            readMinutes: p.readMinutes,
            status: 'published',
            publishedAt: new Date(p.publishedAt),
          },
        });
      }
    }
    seededCheckDone = true;
  } catch (err) {
    console.error('[blog] seed check failed:', err.message);
  }
}

async function getAllPublishedPosts() {
  await ensureSeedPosts();
  return prisma.blogPost.findMany({
    where: { publishedAt: { not: null } },
    orderBy: { publishedAt: 'desc' },
  });
}

// ─── Public: list categories ──────────────────────────────────────────────────
router.get('/categories', async (_req, res, next) => {
  try {
    const posts = await getAllPublishedPosts();
    const map = {};
    PRIMARY_CATEGORIES.forEach((c) => {
      map[c] = 0;
    });
    posts.forEach((p) => {
      if (p.category === 'Journal Prompts') {
        map['Healing & Growth'] = (map['Healing & Growth'] || 0) + 1;
      } else if (p.category === 'Tools & Tips') {
        map['Productivity'] = (map['Productivity'] || 0) + 1;
      } else {
        map[p.category] = (map[p.category] || 0) + 1;
      }
    });
    const list = Object.keys(map).map((c) => ({ category: c, count: map[c] }));
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// ─── Public: list published blog posts ────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 9);
    let posts = await getAllPublishedPosts();

    if (req.query.category) {
      const cat = req.query.category.trim().toLowerCase();
      posts = posts.filter((p) => {
        const pc = (p.category || '').toLowerCase();
        if (cat === 'healing & growth') {
          return pc === 'healing & growth' || pc === 'journal prompts';
        }
        if (cat === 'productivity') {
          return pc === 'productivity' || pc === 'tools & tips';
        }
        return pc === cat;
      });
    }

    if (req.query.q) {
      const q = req.query.q.trim().toLowerCase();
      posts = posts.filter(
        (p) =>
          (p.title || '').toLowerCase().includes(q) ||
          (p.excerpt || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.bodyMarkdown || '').toLowerCase().includes(q)
      );
    }

    const total = posts.length;
    const items = posts.slice(skip, skip + take).map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      category: p.category,
      coverImage: p.coverImage,
      coverAlt: p.coverAlt,
      excerpt: p.excerpt,
      publishedAt: p.publishedAt,
      readMinutes: p.readMinutes,
      authorName: p.authorName,
    }));

    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    next(err);
  }
});

// ─── Admin: list all posts (incl. drafts) — MUST be before /:slug ─────────────
router.get('/admin/all', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    await ensureSeedPosts();
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const [items, total] = await prisma.$transaction([
      prisma.blogPost.findMany({ skip, take, orderBy: { createdAt: 'desc' } }),
      prisma.blogPost.count(),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    next(err);
  }
});

// ─── Public: single blog post (Redis cached 60s) ──────────────────────────────
router.get('/:slug', async (req, res, next) => {
  try {
    const cacheKey = `cache:blog:slug:${req.params.slug}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const posts = await getAllPublishedPosts();
    const post = posts.find((p) => p.slug === req.params.slug);
    if (!post) return res.status(404).json({ message: 'Post not found.' });

    const related = posts
      .filter((p) => p.id !== post.id)
      .slice(0, 3)
      .map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        category: p.category,
        coverImage: p.coverImage,
        coverAlt: p.coverAlt,
        excerpt: p.excerpt,
        publishedAt: p.publishedAt,
        readMinutes: p.readMinutes,
        authorName: p.authorName,
      }));

    const payload = { post, related };
    await cacheSet(cacheKey, payload, 60);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// ─── Admin: create post ───────────────────────────────────────────────────────
router.post('/', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const {
      title, slug, excerpt, bodyMarkdown, bodyHtml, category,
      coverImage, coverAlt, seoTitle, seoDescription, authorName, published,
    } = req.body || {};

    const cleanTitle = String(title || '').trim();
    if (cleanTitle.length < 3) {
      return res.status(400).json({ message: 'Article title must be at least 3 characters.' });
    }
    const finalSlug = slugify(slug || cleanTitle) || `post-${Date.now()}`;
    const renderedHtml = renderContent(bodyHtml, bodyMarkdown);
    const plainBody = String(bodyMarkdown || renderedHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    const readMinutes = estimateReadTime(renderedHtml || plainBody);
    const isPub = published !== false;

    const post = await prisma.blogPost.create({
      data: {
        title: cleanTitle,
        slug: finalSlug,
        excerpt: String(excerpt || '').trim(),
        body: plainBody,
        bodyHtml: renderedHtml,
        category: String(category || 'Mental Wellbeing').trim(),
        coverImage: coverImage ? String(coverImage).trim() : null,
        coverAlt: coverAlt ? String(coverAlt).trim() : null,
        seoTitle: seoTitle ? String(seoTitle).trim() : null,
        seoDescription: seoDescription ? String(seoDescription).trim() : null,
        authorName: String(authorName || 'Paniquill Editorial Team').trim(),
        readMinutes,
        status: isPub ? 'published' : 'draft',
        publishedAt: isPub ? new Date() : null,
      },
    });
    await cacheDelPrefix('cache:blog:');
    await cacheDelPrefix('cache:search:');
    res.status(201).json(post);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'An article with this URL slug already exists.' });
    next(err);
  }
});

// ─── Admin: update post ───────────────────────────────────────────────────────
router.put('/:id', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const existing = await prisma.blogPost.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Post not found.' });

    const {
      title, slug, excerpt, bodyMarkdown, bodyHtml, category,
      coverImage, coverAlt, seoTitle, seoDescription, authorName, published,
    } = req.body || {};

    const cleanTitle = title !== undefined ? String(title).trim() : existing.title;
    const finalSlug = slug ? slugify(slug) : existing.slug;
    const renderedHtml = (bodyHtml !== undefined || bodyMarkdown !== undefined)
      ? renderContent(bodyHtml, bodyMarkdown)
      : existing.bodyHtml;
    const plainBody = bodyMarkdown !== undefined
      ? String(bodyMarkdown)
      : (bodyHtml !== undefined ? renderedHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : existing.body);
    const readMinutes = estimateReadTime(renderedHtml || plainBody);
    const isPub = published !== undefined ? Boolean(published) : Boolean(existing.publishedAt);

    const post = await prisma.blogPost.update({
      where: { id: req.params.id },
      data: {
        title: cleanTitle,
        slug: finalSlug,
        excerpt: excerpt !== undefined ? String(excerpt).trim() : existing.excerpt,
        body: plainBody,
        bodyHtml: renderedHtml,
        category: category !== undefined ? String(category).trim() : existing.category,
        coverImage: coverImage !== undefined ? (String(coverImage).trim() || null) : existing.coverImage,
        coverAlt: coverAlt !== undefined ? (String(coverAlt).trim() || null) : existing.coverAlt,
        seoTitle: seoTitle !== undefined ? (String(seoTitle).trim() || null) : existing.seoTitle,
        seoDescription: seoDescription !== undefined ? (String(seoDescription).trim() || null) : existing.seoDescription,
        authorName: authorName !== undefined ? String(authorName).trim() : existing.authorName,
        readMinutes,
        status: isPub ? 'published' : 'draft',
        publishedAt: isPub ? (existing.publishedAt || new Date()) : null,
      },
    });
    await cacheDelPrefix('cache:blog:');
    await cacheDelPrefix('cache:search:');
    res.json(post);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'Another article already uses that URL slug.' });
    next(err);
  }
});

// ─── Admin: delete post ───────────────────────────────────────────────────────
router.delete('/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.blogPost.delete({ where: { id: req.params.id } });
    await cacheDelPrefix('cache:blog:');
    await cacheDelPrefix('cache:search:');
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Post not found.' });
    next(err);
  }
});

module.exports = router;
