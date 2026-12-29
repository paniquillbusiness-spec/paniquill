'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { paginate, slugify } = require('../lib/utils');
const { sendMail } = require('../lib/mail');
const { enqueue } = require('../lib/queues');
const { getBusyWindows } = require('../lib/googleCalendar');
const { cacheGet, cacheSet, cacheDelPrefix } = require('../lib/redis');
const { getTherapistSlots } = require('../lib/therapistSlots');
const fs = require('fs');
const path = require('path');

const HOUR = 3_600_000;
const IST_OFFSET = 330 * 60_000;
const MIN_NOTICE_HOURS = 2;
const HORIZON_DAYS = 21;
const BOOKINGS_FILE = path.resolve(__dirname, '../../data/bookings.json');

// Default weekly slots (Mon–Sat, IST) used when a therapist has no DB schedule rows yet
const DEFAULT_WEEKLY_SLOTS = {
  1: ['10:00', '11:00', '12:00', '16:00', '17:00'],
  2: ['10:00', '11:00', '12:00', '16:00', '17:00'],
  3: ['10:00', '11:00', '12:00', '16:00', '17:00'],
  4: ['10:00', '11:00', '12:00', '16:00', '17:00'],
  5: ['10:00', '11:00', '12:00', '16:00', '17:00'],
  6: ['10:00', '11:00', '12:00', '16:00', '17:00'],
};

function readLocalBookings(therapistId) {
  try {
    if (!fs.existsSync(BOOKINGS_FILE)) return [];
    const list = JSON.parse(fs.readFileSync(BOOKINGS_FILE, 'utf8'));
    if (!Array.isArray(list)) return [];
    return list.filter(
      (b) =>
        b.therapistId === therapistId &&
        ['pending', 'confirmed', 'completed'].includes(String(b.status || '').toLowerCase())
    );
  } catch (_) {
    return [];
  }
}

let dbUnavailable = false;

function istParts(d) {
  const t = new Date(d.getTime() + IST_OFFSET);
  const p = (n) => String(n).padStart(2, '0');
  return {
    date: `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`,
    weekday: t.getUTCDay(),
    time: `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`,
  };
}

function istMoment(date, time) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET);
}

const SAMPLE_THERAPISTS = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Dr. Sarah Malik',
    slug: 'dr-sarah-malik',
    photoUrl: '/images/about/team-ashima.webp',
    photoAlt: 'Portrait of Dr. Sarah Malik',
    credentials: 'Clinical Psychologist, Ph.D.',
    yearsExperience: 8,
    expertise: ['Anxiety', 'Depression', 'CBT'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 150000,
    sessionMinutes: 50,
    shortBio: 'Specializes in CBT, mindfulness, and evidence-based healing for anxiety, depression, and emotional resilience.',
    fullBio: 'Dr. Sarah Malik is a licensed clinical psychologist with over 8 years of clinical experience guiding adults through anxiety, depression, and life transitions. She integrates Cognitive Behavioral Therapy (CBT), Acceptance and Commitment Therapy (ACT), and mindfulness-based grounding to offer a warm, safe, and confidential space for personal healing.',
    qualifications: 'Ph.D. in Clinical Psychology, M.Phil, Licensed Clinical Psychologist (RCI)',
    discoveryEnabled: true,
    active: true,
    sortOrder: 1,
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Dr. Aarav Mehta',
    slug: 'dr-aarav-mehta',
    photoUrl: '/images/about/team-keethai.webp',
    photoAlt: 'Portrait of Dr. Aarav Mehta',
    credentials: 'Counseling Psychologist, M.Phil',
    yearsExperience: 6,
    expertise: ['Stress', 'Burnout', 'Mindfulness'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 120000,
    sessionMinutes: 50,
    shortBio: 'Focuses on workplace burnout, high stress, and mindfulness techniques for emotional regulation.',
    fullBio: 'Dr. Aarav Mehta works with individuals navigating career stress, chronic burnout, and panic symptoms using mindfulness-based cognitive strategies.',
    qualifications: 'M.Phil Counseling Psychology, Certified MBSR Practitioner',
    discoveryEnabled: true,
    active: true,
    sortOrder: 2,
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Dr. Ananya Roy',
    slug: 'dr-ananya-roy',
    photoUrl: '/images/about/team-roshini.webp',
    photoAlt: 'Portrait of Dr. Ananya Roy',
    credentials: 'Trauma & Somatic Specialist',
    yearsExperience: 10,
    expertise: ['Trauma', 'PTSD', 'Anxiety'],
    languages: ['English', 'Hindi', 'Bengali'],
    sessionMode: 'Online',
    feePaise: 180000,
    sessionMinutes: 50,
    shortBio: 'Integrative therapist specializing in trauma resolution, inner-child work, and somatic grounding.',
    fullBio: 'Dr. Ananya Roy brings over a decade of clinical experience in trauma recovery, somatic therapy, and emotional recalibration.',
    qualifications: 'Ph.D. Clinical Psychology, Certified Somatic Experiencing Practitioner',
    discoveryEnabled: true,
    active: true,
    sortOrder: 3,
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'Dr. Rohan Verma',
    slug: 'dr-rohan-verma',
    photoUrl: '/images/home/story-small-1.webp',
    photoAlt: 'Portrait of Dr. Rohan Verma',
    credentials: 'Clinical Psychologist, M.Sc',
    yearsExperience: 7,
    expertise: ['Anxiety', 'OCD', 'CBT'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 150000,
    sessionMinutes: 50,
    shortBio: 'Specializes in behavioral therapy, intrusive thoughts, and generalized anxiety management.',
    fullBio: 'Dr. Rohan Verma helps individuals overcome cycles of rumination, panic attacks, and obsessive patterns with pragmatic behavioral therapy.',
    qualifications: 'M.Sc Clinical Psychology, RCI Licensed',
    discoveryEnabled: true,
    active: true,
    sortOrder: 4,
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    name: 'Dr. Meera Sen',
    slug: 'dr-meera-sen',
    photoUrl: '/images/home/story-small-2.webp',
    photoAlt: 'Portrait of Dr. Meera Sen',
    credentials: 'Integrative Psychotherapist',
    yearsExperience: 9,
    expertise: ['Relationships', 'Depression', 'Self-Esteem'],
    languages: ['English', 'Hindi', 'Telugu'],
    sessionMode: 'Online',
    feePaise: 160000,
    sessionMinutes: 50,
    shortBio: 'Gentle, client-centered therapist specializing in interpersonal relationships, depressive patterns, and confidence building.',
    fullBio: 'Dr. Meera Sen partners with clients to build secure emotional attachment, overcome negative self-talk, and rediscover purpose.',
    qualifications: 'M.Phil Integrative Psychotherapy',
    discoveryEnabled: true,
    active: true,
    sortOrder: 5,
  },
  {
    id: '66666666-6666-6666-6666-666666666666',
    name: 'Dr. Kabir Kapoor',
    slug: 'dr-kabir-kapoor',
    photoUrl: '/images/home/collage-1.webp',
    photoAlt: 'Portrait of Dr. Kabir Kapoor',
    credentials: 'Wellness & Mindfulness Consultant',
    yearsExperience: 5,
    expertise: ['Stress', 'Anxiety', 'Sleep Issues'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 140000,
    sessionMinutes: 50,
    shortBio: 'Combines breathwork, CBT, and sleep architecture hygiene for restful mind-body wellness.',
    fullBio: 'Dr. Kabir Kapoor guides high-performing professionals to decompress, improve sleep quality, and navigate acute stress triggers.',
    qualifications: 'M.Sc Counseling, Certified Mindfulness Instructor',
    discoveryEnabled: true,
    active: true,
    sortOrder: 6,
  }
];

// ─── Public: list active therapists (Redis cached 60s) ────────────────────────
router.get('/', async (req, res) => {
  const topic = String(req.query.topic || '');
  const cacheKey = `cache:therapists:list:${topic}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  if (!dbUnavailable) {
    try {
      const where = { active: true };
      if (topic) where.expertise = { has: topic };
      const therapists = await prisma.therapist.findMany({
        where,
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          photoUrl: true,
          photoAlt: true,
          credentials: true,
          yearsExperience: true,
          expertise: true,
          languages: true,
          sessionMode: true,
          feePaise: true,
          sessionMinutes: true,
          shortBio: true,
          discoveryEnabled: true,
        },
      });
      if (therapists && therapists.length > 0) {
        await cacheSet(cacheKey, therapists, 60);
        return res.json(therapists);
      }
    } catch (err) {
      dbUnavailable = true;
      console.warn('Prisma therapists query failed, serving sample therapists:', err.message);
    }
  }

  let list = SAMPLE_THERAPISTS;
  if (topic) {
    list = list.filter((t) => t.expertise.includes(topic));
  }
  await cacheSet(cacheKey, list, 60);
  res.json(list);
});

// ─── Admin: all therapists (MUST be before /:slug) ────────────────────────────
router.get('/admin/all', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const [items, total] = await prisma.$transaction([
      prisma.therapist.findMany({ skip, take, orderBy: { sortOrder: 'asc' } }),
      prisma.therapist.count(),
    ]);

    const userIds = items.map((t) => t.userId).filter(Boolean);
    const users = userIds.length
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, email: true, name: true, role: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const enriched = items.map((t) => ({
      ...t,
      user: t.userId ? userMap.get(t.userId) || null : null,
    }));

    res.json({ items: enriched, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Public: therapist profile ────────────────────────────────────────────────
router.get('/:slug', async (req, res) => {
  if (!dbUnavailable) {
    try {
      const t = await prisma.therapist.findUnique({
        where: { slug: req.params.slug },
      });
      if (t && t.active) {
        const { bankName, bankAccountNo, bankIfsc, panNumber, gstin, ...safe } = t;
        return res.json(safe);
      }
    } catch (err) {
      dbUnavailable = true;
      console.warn('Prisma therapist profile query failed, checking sample therapists:', err.message);
    }
  }

  const sample = SAMPLE_THERAPISTS.find((t) => t.slug === req.params.slug);
  if (sample) {
    return res.json(sample);
  }
  res.status(404).json({ message: 'Therapist not found.' });
});

// ─── Public: available slots for a therapist (Redis cached + Google Calendar synced) ───
router.get('/:slug/slots', async (req, res, next) => {
  try {
    let t = null;
    if (!dbUnavailable) {
      try {
        t = await prisma.therapist.findUnique({ where: { slug: req.params.slug } });
        if (t && t.active) {
          const result = await getTherapistSlots(t, { type: req.query.type });
          return res.json(result);
        }
      } catch (err) {
        dbUnavailable = true;
        console.warn('Prisma slots query failed, using fallback schedule:', err.message);
      }
    }

    t = SAMPLE_THERAPISTS.find((s) => s.slug === req.params.slug) || null;
    if (!t || !t.active) return res.status(404).json({ message: 'Therapist not found.' });
    const busy = readLocalBookings(t.id);
    const now = Date.now();
    const to = new Date(now + (HORIZON_DAYS + 1) * 24 * HOUR);
    const slotMinutes = req.query.type === 'discovery' ? 15 : (t.sessionMinutes || 50);
    const byDay = new Map(Object.entries(DEFAULT_WEEKLY_SLOTS).map(([k, v]) => [Number(k), v]));
    const busyIntervals = busy.map((b) => ({
      start: new Date(b.startsAt).getTime(),
      end: b.endsAt ? new Date(b.endsAt).getTime() : new Date(b.startsAt).getTime() + (t.sessionMinutes || 50) * 60_000,
    }));
    const overlapsBusy = (s, e) => busyIntervals.some((b) => s < b.end && e > b.start);
    const days = [];
    for (let i = 0; i <= HORIZON_DAYS; i++) {
      const { date, weekday } = istParts(new Date(now + i * 24 * HOUR));
      const times = (byDay.get(weekday) || [])
        .slice().sort()
        .map((time) => ({ time, at: istMoment(date, time) }))
        .filter((x) => x.at.getTime() >= now + MIN_NOTICE_HOURS * HOUR && x.at < to && !overlapsBusy(x.at.getTime(), x.at.getTime() + slotMinutes * 60_000))
        .map((x) => ({ time: x.time, startsAt: x.at.toISOString() }));
      if (times.length && !days.some((d) => d.date === date)) days.push({ date, times });
    }
    res.json({ days, sessionMinutes: t.sessionMinutes || 50, feePaise: t.feePaise, discoveryEnabled: t.discoveryEnabled, timezone: 'Asia/Kolkata', calendarSynced: false, calendarSource: 'schedule' });
  } catch (err) { next(err); }
});

function genTempPassword(len = 14) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const syms = '!@#$%&*';
  const all = upper + lower + digits + syms;
  const pick = (s) => s[crypto.randomInt(0, s.length)];
  const chars = [pick(upper), pick(upper), pick(lower), pick(lower), pick(digits), pick(digits), pick(syms)];
  while (chars.length < len) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function buildTherapistWelcomeEmail(therapist, email, tempPassword) {
  const portalUrl = `${(process.env.THERAPIST_PORTAL_URL || 'http://localhost:3002').replace(/\/$/, '')}/login`;
  const titleLine = therapist.designation || therapist.credentials || 'Clinical Therapist';
  const subject = `Welcome to Paniquill, ${therapist.name} — Your Confidential Therapist Portal Access`;
  const text = [
    `Dear ${therapist.name},`,
    '',
    `It is our genuine honour to welcome you to the Paniquill clinical family as ${titleLine}.`,
    'At Paniquill, every conversation is a quiet turning point for someone navigating anxiety, overwhelm, or a difficult season. Having a clinician of your empathy and calibre alongside us means the world to our community.',
    '',
    'Your private Therapist Portal workspace is now ready. Below are your confidential sign-in credentials:',
    `  Portal URL: ${portalUrl}`,
    `  Login ID (Email): ${email}`,
    `  Temporary Password: ${tempPassword}`,
    '',
    'IMPORTANT SECURITY STEP:',
    'When you sign in for the first time, you will be asked to create your own permanent password before accessing your sessions, availability, and payouts.',
    '',
    'Please keep these credentials strictly confidential. If you need any assistance getting set up, simply reply to this email and our team will be right beside you.',
    '',
    'With gratitude and warm regards,',
    'The Paniquill Clinical & Care Team',
    'therapist@paniquill.com',
  ].join('\n');

  const html = `
  <div style="margin:0;padding:28px 16px;background:#FDF8F4;font-family:'Poppins',Arial,Helvetica,sans-serif;color:#1f2937;">
    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #EBE0D6;border-radius:18px;overflow:hidden;">
      <div style="background:#003366;padding:28px 32px;color:#FFFFFF;">
        <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;opacity:0.78;">Paniquill Clinical Community</div>
        <h1 style="margin:8px 0 4px;font-family:Georgia,'Playfair Display',serif;font-size:26px;font-weight:700;color:#FFFFFF;">
          Welcome to Paniquill, ${therapist.name}
        </h1>
        <div style="font-size:13px;color:#E4C7B7;">${titleLine}</div>
      </div>

      <div style="padding:28px 32px;line-height:1.68;font-size:14.5px;color:#334155;">
        <p style="margin:0 0 14px;">Dear <strong>${therapist.name}</strong>,</p>
        <p style="margin:0 0 14px;">
          It is a true honour to welcome you to the <strong>Paniquill</strong> family. Every person who reaches out for therapy places deep trust in our hands—and we are grateful to have your clinical wisdom, compassion, and care guiding them toward steadier ground.
        </p>
        <p style="margin:0 0 20px;">
          Your private <strong>Therapist Portal</strong> is ready, where you can manage your bookings, session links, weekly availability, days off, and payouts in one calm workspace.
        </p>

        <div style="background:#FDF8F4;border:1px solid #EBE0D6;border-left:4px solid #003366;border-radius:12px;padding:18px 20px;margin:0 0 20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#D96236;margin-bottom:10px;">
            Confidential Login Credentials
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr>
              <td style="padding:5px 0;color:#64748b;width:155px;">Portal Link</td>
              <td style="padding:5px 0;"><a href="${portalUrl}" style="color:#003366;font-weight:600;">${portalUrl}</a></td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Login ID (Email)</td>
              <td style="padding:5px 0;color:#003366;font-weight:600;">${email}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Temporary Password</td>
              <td style="padding:5px 0;"><code style="background:#F5ECE5;color:#003366;padding:4px 10px;border-radius:6px;font-size:14px;font-weight:700;letter-spacing:0.03em;">${tempPassword}</code></td>
            </tr>
          </table>
        </div>

        <div style="background:#F5ECE5;border-radius:10px;padding:13px 16px;font-size:13px;color:#003366;margin:0 0 22px;">
          <strong>First-Time Sign-In Security:</strong> When you log in for the first time with this temporary password, you will be guided to set your own permanent password before accessing your workspace.
        </div>

        <p style="margin:0 0 24px;text-align:center;">
          <a href="${portalUrl}" style="display:inline-block;background:#003366;color:#FFFFFF;text-decoration:none;padding:13px 28px;border-radius:999px;font-weight:600;font-size:14px;">
            Sign In to Therapist Portal →
          </a>
        </p>

        <p style="margin:0;color:#64748b;font-size:13px;">
          Please treat this email as strictly confidential. If you have any questions while onboarding, simply reply to this email—we are always here for you.
        </p>
        <p style="margin:18px 0 0;color:#003366;font-weight:600;">
          With warm regards,<br/>The Paniquill Clinical &amp; Care Team
        </p>
      </div>
    </div>
  </div>`;

  return { subject, text, html };
}

function pickTherapistFields(body = {}) {
  const data = {};
  const strFields = [
    'name', 'slug', 'photoUrl', 'photoAlt', 'credentials', 'sessionMode', 'shortBio', 'fullBio',
    'qualifications', 'meetingLink', 'bankName', 'bankAccountNo', 'bankIfsc', 'panNumber',
    'email', 'phone', 'designation', 'gender', 'city', 'licenseNumber', 'licensingBody',
    'licenseDocUrl', 'agreementDocUrl',
  ];
  for (const k of strFields) {
    if (body[k] !== undefined) {
      const v = body[k] === null ? null : String(body[k]).trim();
      data[k] = k === 'email' && v ? v.toLowerCase() : v;
    }
  }
  if (body.yearsExperience !== undefined) data.yearsExperience = body.yearsExperience === '' || body.yearsExperience === null ? null : (parseInt(body.yearsExperience, 10) || 0);
  if (body.feePaise !== undefined) data.feePaise = body.feePaise === '' || body.feePaise === null ? null : (parseInt(body.feePaise, 10) || 0);
  if (body.sessionMinutes !== undefined) data.sessionMinutes = body.sessionMinutes === '' || body.sessionMinutes === null ? null : (parseInt(body.sessionMinutes, 10) || null);
  if (body.commissionPct !== undefined) data.commissionPct = body.commissionPct === '' || body.commissionPct === null ? 20 : (parseInt(body.commissionPct, 10) || 20);
  if (body.sortOrder !== undefined) data.sortOrder = parseInt(body.sortOrder, 10) || 0;
  if (body.expertise !== undefined) data.expertise = Array.isArray(body.expertise) ? body.expertise.map((s) => String(s).trim()).filter(Boolean) : [];
  if (body.languages !== undefined) data.languages = Array.isArray(body.languages) ? body.languages.map((s) => String(s).trim()).filter(Boolean) : [];
  if (body.discoveryEnabled !== undefined) data.discoveryEnabled = Boolean(body.discoveryEnabled);
  if (body.showPrice !== undefined) data.showPrice = Boolean(body.showPrice);
  if (body.active !== undefined) data.active = Boolean(body.active);
  if (body.agreementSignedAt !== undefined) {
    data.agreementSignedAt = body.agreementSignedAt ? new Date(body.agreementSignedAt) : null;
  }
  return data;
}

async function provisionTherapistPortalAccount(therapist, rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { portalAccount: null, emailStatus: { sent: false, to: null, error: 'No email provided — skipped portal login & welcome email.' } };
  }

  const tempPassword = genTempPassword(14);
  const passwordHash = await bcrypt.hash(tempPassword, 12);
  let user = await prisma.user.findUnique({ where: { email } });
  let createdNew = false;

  if (user) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { role: 'THERAPIST', passwordHash, mustChangePassword: true },
    });
  } else {
    createdNew = true;
    user = await prisma.user.create({
      data: {
        email,
        name: therapist.name,
        passwordHash,
        role: 'THERAPIST',
        mustChangePassword: true,
        trialEndsAt: new Date(Date.now() + 365 * 24 * 3600 * 1000),
      },
    });
  }

  await prisma.therapist.update({
    where: { id: therapist.id },
    data: { userId: user.id, email },
  });

  const { subject, text, html } = buildTherapistWelcomeEmail(therapist, email, tempPassword);
  const fromAddr = process.env.EMAIL_FROM_THERAPY || process.env.EMAIL_FROM || 'therapist@paniquill.com';
  const mailPayload = {
    from: `"Paniquill Clinical Team" <${fromAddr}>`,
    to: email,
    subject,
    text,
    html,
  };
  let emailStatus = { sent: false, queued: false, to: email, error: null };
  let timer;
  try {
    // Cap inline SMTP wait at 9s so reverse proxies (Vercel 25s) never 502 while DB is already saved.
    await Promise.race([
      sendMail(mailPayload),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('SMTP_TIMEOUT')), 9000); }),
    ]);
    emailStatus = { sent: true, queued: false, to: email, error: null };
  } catch (mailErr) {
    enqueue('email', 'therapist-welcome', mailPayload).catch(() => {});
    const isTimeout = mailErr.message === 'SMTP_TIMEOUT';
    emailStatus = {
      sent: false,
      queued: true,
      to: email,
      error: isTimeout
        ? 'Mail server was slow — welcome email queued for background delivery. You can also share the temporary password below.'
        : `${mailErr.message || 'SMTP delivery failed'} — queued for background retry.`,
    };
  } finally {
    clearTimeout(timer);
  }

  return {
    portalAccount: { created: createdNew, email, tempPassword, userId: user.id },
    emailStatus,
  };
}

// ─── Admin: create therapist (auto-provisions portal login + sends welcome email if email provided) ─
router.post('/', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const data = pickTherapistFields(req.body);
    if (!data.name || data.name.length < 2) {
      return res.status(400).json({ message: 'Therapist full name is required.' });
    }
    if (!data.slug) data.slug = slugify(data.name);

    const t = await prisma.therapist.create({ data });
    await cacheDelPrefix('cache:therapists:');

    let portalAccount = null;
    let emailStatus = { sent: false, to: null, error: 'No email provided — portal login not created yet.' };
    if (data.email && req.body.createPortalAccount !== false) {
      const prov = await provisionTherapistPortalAccount(t, data.email);
      portalAccount = prov.portalAccount;
      emailStatus = prov.emailStatus;
    }

    const fresh = await prisma.therapist.findUnique({ where: { id: t.id } });
    res.status(201).json({ ...fresh, portalAccount, emailStatus });
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'A therapist with this URL slug already exists. Choose a different slug.' });
    next(err);
  }
});

// ─── Admin: update therapist ──────────────────────────────────────────────────
router.put('/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const data = pickTherapistFields(req.body);
    const t = await prisma.therapist.update({ where: { id: req.params.id }, data });
    await cacheDelPrefix('cache:therapists:');
    res.json(t);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Therapist not found.' });
    if (err.code === 'P2002') return res.status(409).json({ message: 'Slug already in use.' });
    next(err);
  }
});

// ─── Admin: delete therapist ──────────────────────────────────────────────────
router.delete('/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.therapist.delete({ where: { id: req.params.id } });
    await cacheDelPrefix('cache:therapists:');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Admin: create / resend portal account & welcome email for therapist ──────
router.post('/admin/:id/account', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const t = await prisma.therapist.findUnique({ where: { id: req.params.id } });
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const email = (req.body.email || t.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return res.status(400).json({ message: 'Valid email address is required.' });

    const { portalAccount, emailStatus } = await provisionTherapistPortalAccount(t, email);
    res.status(201).json({ ok: true, ...portalAccount, emailStatus });
  } catch (err) { next(err); }
});

// ─── Admin: reorder therapists ────────────────────────────────────────────────
router.post('/admin/reorder', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { ids } = req.body; // array of therapist IDs in ordered sequence
    if (!Array.isArray(ids)) return res.status(400).json({ message: 'ids array required' });
    await Promise.all(
      ids.map((id, index) =>
        prisma.therapist.update({
          where: { id },
          data: { sortOrder: index },
        })
      )
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
