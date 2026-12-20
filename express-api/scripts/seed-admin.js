'use strict';
const bcrypt = require('bcryptjs');
const prisma = require('../src/prisma');

async function seedAdmin() {
  const passwordHash = await bcrypt.hash('Admin@123', 12);

  // Seed exclusively into isolated `admin_users` table (never customer `users` table)
  await prisma.adminUser.upsert({
    where: { email: 'admin@paniquill.com' },
    update: { name: 'Super Admin', role: 'OWNER', staffRole: 'SUPER_ADMIN', passwordHash, active: true },
    create: { email: 'admin@paniquill.com', name: 'Super Admin', role: 'OWNER', staffRole: 'SUPER_ADMIN', passwordHash, active: true },
  });

  await prisma.adminUser.upsert({
    where: { email: 'admin@example.com' },
    update: { name: 'Paniquill Admin', role: 'ADMIN', staffRole: 'SUPER_ADMIN', passwordHash, active: true },
    create: { email: 'admin@example.com', name: 'Paniquill Admin', role: 'ADMIN', staffRole: 'SUPER_ADMIN', passwordHash, active: true },
  });

  // Remove any legacy admin records from the public `users` table so tables stay 100% separated
  await prisma.user.deleteMany({
    where: { email: { in: ['admin@paniquill.com', 'admin@example.com'] } },
  });

  console.log('Isolated `admin_users` accounts configured:');
  console.log(' - admin@paniquill.com / Admin@123 (OWNER)');
  console.log(' - admin@example.com / Admin@123 (ADMIN)');
}

seedAdmin()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
