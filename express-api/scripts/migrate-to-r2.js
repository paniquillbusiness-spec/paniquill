'use strict';
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const prisma = require('../src/prisma');
const { isR2Configured, mimeForExt, uploadToR2 } = require('../src/lib/r2Storage');

const ROOT = path.resolve(__dirname, '../..');
const WEB_IMG_DIR = path.join(ROOT, 'website', 'public', 'img');
const BLOG_UI_DIR = path.join(ROOT, 'admin-panel', 'public', 'images', 'blog', 'ui');
const REWRITES_OUT = path.join(ROOT, 'website', 'lib', 'r2Rewrites.mjs');

// Exact organized Cloudflare R2 folder mapping for EVERY static asset in website/public/img
const FILE_FOLDER_MAP = {
  // Brand & site-wide illustrations
  'logo.png': 'brand',
  'logo.webp': 'brand',
  'cozy/illoQuillBook.png': 'brand',
  'cozy/illoQuillJournal.png': 'brand',
  'cozy/illoPlantClay.png': 'brand',
  'cozy/illoPlantNavy.png': 'brand',

  // Pages -> Home
  'cozy/heroMood.webp': 'pages/home',
  'cozy/heroScribble.svg': 'pages/home',
  'cozy/aboutArch.webp': 'pages/home',
  'cozy/aboutRound.webp': 'pages/home',
  'cozy/aboutGlow.svg': 'pages/home',
  'cozy/deskPhoto.webp': 'pages/home',

  // Pages -> About & Community
  'author.webp': 'pages/about',
  'reading.webp': 'pages/about',
  'ashima.webp': 'pages/about',
  'keethai.webp': 'pages/about',
  'roshini.webp': 'pages/about',
  'community1.webp': 'pages/about',
  'community2.webp': 'pages/about',
  'workshop1.webp': 'pages/about',
  'workshop2.webp': 'pages/about',
  'workshop4.webp': 'pages/about',
  'workshop5.webp': 'pages/about',

  // Pages -> Careers, Collaborate, Auth
  'studio.webp': 'pages/careers',
  'team.webp': 'pages/careers',
  'designer.webp': 'pages/careers',
  'workshopAI.webp': 'pages/collaborate',
  'cozy/authPhoto.webp': 'pages/auth',

  // Pages -> Therapy
  'cozy/therapyVisual.webp': 'pages/therapy',
  'counselling.webp': 'pages/therapy',
  'videoCall.webp': 'pages/therapy',
  'therapistSmile.webp': 'pages/therapy',

  // Pages -> Journal Hub & Free Tools (sub-pages)
  'stressedDesk.webp': 'pages/journal-hub',
  'breathWindow.webp': 'pages/free-tools/overview',
  'chaiNote.webp': 'pages/free-tools/overview',
  'handsFidget.webp': 'pages/free-tools/overview',
  'seedling.webp': 'pages/free-tools/overview',
  'panicAI.webp': 'pages/free-tools/overview',
  'parkWalk.webp': 'pages/free-tools/overview',
  'balcony.webp': 'pages/free-tools/overview',
  'cozy/dial.svg': 'pages/free-tools/anxiety-meter',
  'cozy/needle.svg': 'pages/free-tools/anxiety-meter',
  'chaiHands.webp': 'pages/free-tools/reflection-prompts',
  'nightJournal.webp': 'pages/free-tools/reflection-prompts',
  'handPaw.webp': 'pages/free-tools/sample-pages',
  'jpage.webp': 'pages/free-tools/sample-pages',
  'spread.webp': 'pages/free-tools/sample-pages',
  'paws.webp': 'pages/free-tools/sample-pages',

  // Pages -> Blog
  'nightAwake.webp': 'pages/blog',

  // Pages -> Shop & Products
  'cover.webp': 'products/journal/images',
  'cozy/journalCover.webp': 'products/journal/images',
  'cozy/journalSpread.webp': 'products/journal/images',
  'paper.webp': 'products/journal/images',
  'cutJournal.webp': 'products/journal/images',
  'sceneJournal.webp': 'products/journal/images',
  'box.webp': 'products/careinabox/images',
  'boxJ.webp': 'products/careinabox/images',
  'careBox.webp': 'products/careinabox/images',
  'careOpen.webp': 'products/careinabox/images',
  'sceneCare.webp': 'products/careinabox/images',
  'giftWrap.webp': 'pages/shop',
  'sceneBundle.webp': 'pages/shop',
  'sceneBundlePeach.webp': 'pages/shop',
  'sceneNiche.webp': 'pages/shop',
  'sceneNook.webp': 'pages/shop',
};

function walkFiles(dir, baseDir = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, baseDir));
    else out.push({ full, rel: path.relative(baseDir, full).replace(/\\/g, '/') });
  }
  return out;
}

(async () => {
  if (!isR2Configured()) {
    throw new Error('R2 is not configured in express-api/.env');
  }

  const rewritePairs = [];
  const urlByLocalPath = new Map();

  // 1. Upload all website/public/img/* files into their organized folders
  const webFiles = walkFiles(WEB_IMG_DIR);
  let uploadedCount = 0;
  for (const f of webFiles) {
    const folder = FILE_FOLDER_MAP[f.rel] || 'pages/misc';
    const fileName = path.basename(f.rel);
    const key = `${folder}/${fileName}`;
    const ext = path.extname(fileName);
    const buf = fs.readFileSync(f.full);
    const res = await uploadToR2({ buffer: buf, key, contentType: mimeForExt(ext), isPrivate: false });
    const localUrl = `/img/${f.rel}`;
    urlByLocalPath.set(localUrl, res.url);
    rewritePairs.push({ source: localUrl, destination: res.url });
    uploadedCount++;
  }

  // 2. Upload admin blog UI images into blog/editorial/
  const blogUiFiles = walkFiles(BLOG_UI_DIR);
  for (const f of blogUiFiles) {
    const fileName = path.basename(f.rel);
    const key = `blog/editorial/${fileName}`;
    const ext = path.extname(fileName);
    const buf = fs.readFileSync(f.full);
    const res = await uploadToR2({ buffer: buf, key, contentType: mimeForExt(ext), isPrivate: false });
    urlByLocalPath.set(`/images/blog/ui/${fileName}`, res.url);
    rewritePairs.push({ source: `/images/blog/ui/${fileName}`, destination: res.url });
    uploadedCount++;
  }

  // 3. Write Next.js rewrite map so EVERY /img/... path serves directly from Cloudflare R2 CDN
  const mjs = `// Auto-generated by express-api/scripts/migrate-to-r2.js — serves all static website images from Cloudflare R2 CDN\nexport const R2_IMAGE_REWRITES = ${JSON.stringify(rewritePairs, null, 2)};\n`;
  fs.writeFileSync(REWRITES_OUT, mjs, 'utf8');

  // 4. Update PostgreSQL products.images, blog_posts.coverImage, therapists.photoUrl to R2 CDN URLs
  let dbProductsUpdated = 0;
  const products = await prisma.product.findMany();
  for (const p of products) {
    let imgs = [];
    if (Array.isArray(p.images)) imgs = p.images;
    else if (typeof p.images === 'string' && p.images.trim()) {
      try { imgs = JSON.parse(p.images); } catch { imgs = [p.images]; }
    }
    let changed = false;
    const nextImgs = imgs.map((u) => {
      if (urlByLocalPath.has(u)) { changed = true; return urlByLocalPath.get(u); }
      return u;
    });
    if (changed) {
      await prisma.product.update({ where: { id: p.id }, data: { images: JSON.stringify(nextImgs) } });
      dbProductsUpdated++;
    }
  }

  let dbPostsUpdated = 0;
  const posts = await prisma.blogPost.findMany();
  for (const post of posts) {
    if (post.coverImage && urlByLocalPath.has(post.coverImage)) {
      await prisma.blogPost.update({ where: { id: post.id }, data: { coverImage: urlByLocalPath.get(post.coverImage) } });
      dbPostsUpdated++;
    }
  }

  let dbTherapistsUpdated = 0;
  const therapists = await prisma.therapist.findMany();
  for (const t of therapists) {
    if (t.photoUrl && urlByLocalPath.has(t.photoUrl)) {
      await prisma.therapist.update({ where: { id: t.id }, data: { photoUrl: urlByLocalPath.get(t.photoUrl) } });
      dbTherapistsUpdated++;
    }
  }

  console.log('R2_MIGRATION_COMPLETE:', JSON.stringify({
    uploadedCount,
    rewriteCount: rewritePairs.length,
    dbProductsUpdated,
    dbPostsUpdated,
    dbTherapistsUpdated,
    samplePublicUrl: rewritePairs[0]?.destination,
  }));
  await prisma.$disconnect();
  process.exit(0);
})().catch((err) => {
  console.error('R2_MIGRATION_FAILED:', err);
  process.exit(1);
});
