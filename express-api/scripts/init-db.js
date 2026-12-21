'use strict';
const { execSync } = require('child_process');
const prisma = require('../src/prisma');

// Only push Prisma schema on a fresh DB so subsequent deploys never drop ensureRuntimeSchema() tables/columns.
(async () => {
  await prisma.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
  const rows = await prisma.$queryRawUnsafe("SELECT to_regclass('public.users')::text AS tbl");
  await prisma.$disconnect();
  if (!rows[0]?.tbl) {
    execSync('npx prisma db push --skip-generate', { stdio: 'inherit' });
  }
})().catch((err) => {
  console.error('[init-db]', err.message);
  process.exit(1);
});
