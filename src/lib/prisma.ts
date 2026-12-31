import { PrismaClient } from "@prisma/client";

function resolveDatasourceUrl(): string | undefined {
  const raw =
    process.env.DATABASE_URL?.trim() || process.env.DIRECT_URL?.trim();
  if (!raw) return undefined;

  // Strip accidental surrounding quotes from Dashboard env paste
  const cleaned = raw.replace(/^["']+|["']+$/g, "").trim();
  if (!cleaned) return undefined;

  try {
    const parsed = new URL(cleaned);
    const isSupabasePooler = parsed.hostname.includes("pooler.supabase.com");

    if (isSupabasePooler) {
      const isTransactionPooler = parsed.port === "6543" || !parsed.port;
      if (isTransactionPooler && !parsed.searchParams.has("pgbouncer")) {
        parsed.searchParams.set("pgbouncer", "true");
      }
      if (
        process.env.NODE_ENV === "production" &&
        !parsed.searchParams.has("connection_limit")
      ) {
        parsed.searchParams.set(
          "connection_limit",
          isTransactionPooler ? "5" : "2"
        );
      }
      if (!parsed.searchParams.has("pool_timeout")) {
        parsed.searchParams.set("pool_timeout", "20");
      }
      if (!parsed.searchParams.has("sslmode")) {
        parsed.searchParams.set("sslmode", "require");
      }
      return parsed.toString();
    }
    return cleaned;
  } catch {
    return cleaned;
  }
}

const resolvedUrl = resolveDatasourceUrl();

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    transactionOptions: {
      maxWait: 15000,
      timeout: 30000,
    },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
