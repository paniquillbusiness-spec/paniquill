'use strict';
const { PrismaClient } = require('@prisma/client');

// Singleton pattern — reuse across hot-reloads in development
const globalForPrisma = global;
if (!globalForPrisma.__prisma) {
  globalForPrisma.__prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });
}

const prisma = globalForPrisma.__prisma;
module.exports = prisma;

