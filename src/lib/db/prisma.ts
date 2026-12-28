import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getRequiredDatabaseUrl } from "@/lib/env";

interface GlobalPrismaState {
  prismaClient?: PrismaClient;
  pgPool?: Pool;
}

const globalForPrisma = globalThis as unknown as GlobalPrismaState;

/**
 * Returns a shared PrismaClient backed by a bounded `pg.Pool` suitable for a 2C2G ECS.
 * Throws immediately if `DATABASE_URL` is missing (never silently falls back to mock data).
 */
export function getPrismaClient(): PrismaClient {
  if (globalForPrisma.prismaClient) {
    return globalForPrisma.prismaClient;
  }

  const connectionString = getRequiredDatabaseUrl();
  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  globalForPrisma.pgPool = pool;
  globalForPrisma.prismaClient = client;

  return client;
}

export async function checkDatabaseHealth(): Promise<void> {
  const prisma = getPrismaClient();
  await prisma.$queryRaw`SELECT 1`;
}
