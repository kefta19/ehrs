import "server-only";

import { PrismaNeon } from "@prisma/adapter-neon";
import { Prisma, PrismaClient } from "@/app/generated/prisma/client";

const SCHEMA_FINGERPRINT = Object.keys(
  Prisma.BuyerBidRegistrationScalarFieldEnum,
).join(",");

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaFingerprint: string | undefined;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is missing");
  }

  const adapter = new PrismaNeon({ connectionString });

  return new PrismaClient({ adapter });
}

const shouldRecreate =
  !globalForPrisma.prisma ||
  globalForPrisma.prismaFingerprint !== SCHEMA_FINGERPRINT;

if (shouldRecreate && globalForPrisma.prisma) {
  globalForPrisma.prisma.$disconnect().catch(() => undefined);
}

export const prisma = shouldRecreate
  ? createPrismaClient()
  : globalForPrisma.prisma!;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaFingerprint = SCHEMA_FINGERPRINT;
}
