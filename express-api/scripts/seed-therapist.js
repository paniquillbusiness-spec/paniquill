'use strict';
const prisma = require('../src/prisma');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('Seeding example therapist account...');

  const email = 'therapist@example.com';
  const plainPassword = 'Therapist@123';
  const passwordHash = await bcrypt.hash(plainPassword, 10);
  const trialEndsAt = new Date(Date.now() + 30 * 86400000);

  // 1. Create or update User
  let user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: 'Dr. Priya Sharma',
        role: 'THERAPIST',
        passwordHash,
      },
    });
  } else {
    user = await prisma.user.create({
      data: {
        email,
        name: 'Dr. Priya Sharma',
        role: 'THERAPIST',
        passwordHash,
        trialEndsAt,
      },
    });
  }
  console.log('User created:', user.email, 'ID:', user.id);

  // 2. Create sample client users for appointments
  const clients = [
    { email: 'aarav.patel@example.com', name: 'Aarav Patel' },
    { email: 'meera.sen@example.com', name: 'Meera Sen' },
    { email: 'rohan.verma@example.com', name: 'Rohan Verma' },
  ];
  const clientUsers = [];
  for (const c of clients) {
    let cu = await prisma.user.findUnique({ where: { email: c.email } });
    if (!cu) {
      cu = await prisma.user.create({
        data: {
          email: c.email,
          name: c.name,
          role: 'USER',
          passwordHash,
          trialEndsAt,
        },
      });
    }
    clientUsers.push(cu);
  }

  // 3. Create or update Therapist profile
  const slug = 'dr-priya-sharma';
  let therapist = await prisma.therapist.findUnique({ where: { slug } });
  const therapistData = {
    name: 'Dr. Priya Sharma',
    slug,
    userId: user.id,
    credentials: 'M.Phil Clinical Psychology, RCI Registered',
    yearsExperience: 8,
    expertise: ['Anxiety', 'Panic Attacks', 'CBT', 'Burnout', 'Stress'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 150000, // ₹1,500
    sessionMinutes: 50,
    discoveryEnabled: true,
    shortBio: 'Compassionate trauma-informed clinical psychologist specializing in anxiety disorders, panic relief, and cognitive behavioral therapy.',
    fullBio: 'Dr. Priya Sharma is an RCI-registered clinical psychologist with over 8 years of experience guiding adults through generalized anxiety, panic episodes, and life transitions. She integrates Cognitive Behavioral Therapy (CBT), Mindfulness-Based Stress Reduction (MBSR), and somatic grounding practices to provide a safe, structured space for inner healing.',
    qualifications: 'M.Phil in Clinical Psychology (NIMHANS), M.Sc. Applied Psychology. RCI License No. CRR/2018/A84920',
    photoUrl: '/images/team-ashima.webp',
    photoAlt: 'Portrait of Dr. Priya Sharma',
    meetingLink: 'https://meet.google.com/xyz-pqrs-uvw',
    bankName: 'HDFC Bank',
    bankAccountNo: '50100492817291',
    bankIfsc: 'HDFC0001234',
    panNumber: 'ABCPS1234K',
    commissionPct: 20,
    active: true,
    sortOrder: 0,
  };

  if (therapist) {
    therapist = await prisma.therapist.update({
      where: { id: therapist.id },
      data: therapistData,
    });
  } else {
    therapist = await prisma.therapist.create({
      data: therapistData,
    });
  }
  console.log('Therapist profile created:', therapist.name, 'ID:', therapist.id);

  // 4. Create weekly availability (Mon-Fri)
  const defaultTimes = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];
  for (let weekday = 1; weekday <= 5; weekday++) {
    await prisma.therapistAvailability.upsert({
      where: {
        therapistId_weekday: {
          therapistId: therapist.id,
          weekday,
        },
      },
      update: { times: defaultTimes },
      create: {
        therapistId: therapist.id,
        weekday,
        times: defaultTimes,
      },
    });
  }
  console.log('Weekly availability populated (Mon-Fri 10:00 - 17:00)');

  // 5. Create sample bookings
  await prisma.booking.deleteMany({ where: { therapistId: therapist.id } });

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  // Booking 1: Today at 11:00 AM IST
  const today1Start = new Date(Date.UTC(y, m, d, 5, 30, 0));
  const today1End = new Date(Date.UTC(y, m, d, 6, 20, 0));
  await prisma.booking.create({
    data: {
      userId: clientUsers[0].id,
      therapistId: therapist.id,
      type: 'session',
      startsAt: today1Start,
      endsAt: today1End,
      amountPaise: 150000,
      status: 'confirmed',
      meetingLink: 'https://meet.google.com/xyz-pqrs-uvw',
    },
  });

  // Booking 2: Today at 3:00 PM IST (Discovery Call)
  const today2Start = new Date(Date.UTC(y, m, d, 9, 30, 0));
  const today2End = new Date(Date.UTC(y, m, d, 9, 45, 0));
  await prisma.booking.create({
    data: {
      userId: clientUsers[1].id,
      therapistId: therapist.id,
      type: 'discovery',
      startsAt: today2Start,
      endsAt: today2End,
      amountPaise: 0,
      status: 'confirmed',
      meetingLink: 'https://meet.google.com/xyz-pqrs-uvw',
    },
  });

  // Booking 3: Tomorrow at 2:00 PM IST
  const tomorrowStart = new Date(Date.UTC(y, m, d + 1, 8, 30, 0));
  const tomorrowEnd = new Date(Date.UTC(y, m, d + 1, 9, 20, 0));
  await prisma.booking.create({
    data: {
      userId: clientUsers[2].id,
      therapistId: therapist.id,
      type: 'session',
      startsAt: tomorrowStart,
      endsAt: tomorrowEnd,
      amountPaise: 150000,
      status: 'confirmed',
      meetingLink: 'https://meet.google.com/xyz-pqrs-uvw',
    },
  });

  // Booking 4 & 5: Past completed sessions in current month
  const past1Start = new Date(Date.UTC(y, m, Math.max(1, d - 1), 5, 30, 0));
  const past1End = new Date(Date.UTC(y, m, Math.max(1, d - 1), 6, 20, 0));
  await prisma.booking.create({
    data: {
      userId: clientUsers[0].id,
      therapistId: therapist.id,
      type: 'session',
      startsAt: past1Start,
      endsAt: past1End,
      amountPaise: 150000,
      status: 'completed',
      meetingLink: 'https://meet.google.com/xyz-pqrs-uvw',
    },
  });

  const past2Start = new Date(Date.UTC(y, m, Math.max(1, d - 2), 8, 30, 0));
  const past2End = new Date(Date.UTC(y, m, Math.max(1, d - 2), 9, 20, 0));
  await prisma.booking.create({
    data: {
      userId: clientUsers[1].id,
      therapistId: therapist.id,
      type: 'session',
      startsAt: past2Start,
      endsAt: past2End,
      amountPaise: 150000,
      status: 'completed',
      meetingLink: 'https://meet.google.com/xyz-pqrs-uvw',
    },
  });

  console.log('Sample bookings created successfully:');
  console.log('  1. Today 11:00 AM IST - Therapy Session with Aarav Patel (Confirmed)');
  console.log('  2. Today 03:00 PM IST - Free Discovery Call with Meera Sen (Confirmed)');
  console.log('  3. Tomorrow 02:00 PM IST - Upcoming Session with Rohan Verma (Confirmed)');
  console.log('  4. Completed Session 1 - Rs 1,500');
  console.log('  5. Completed Session 2 - Rs 1,500');
  console.log('\n===========================================');
  console.log('  THERAPIST LOGIN READY:');
  console.log('  Portal URL: http://localhost:3002/login');
  console.log('  Email:      ' + email);
  console.log('  Password:   ' + plainPassword);
  console.log('===========================================\n');
}

seed()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
