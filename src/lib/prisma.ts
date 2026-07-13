import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'path';

const globalForPrisma = global as unknown as { prismaClient: PrismaClient };

if (!globalForPrisma.prismaClient) {
  // Use absolute path for SQLite file to ensure Next.js API routes find it consistently
  const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');
  
  const adapter = new PrismaBetterSqlite3({
    url: `file:${dbPath}`,
  });
  
  globalForPrisma.prismaClient = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
}

export const prisma = globalForPrisma.prismaClient;
