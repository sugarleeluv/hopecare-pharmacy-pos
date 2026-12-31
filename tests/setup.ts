/**
 * Harus diimpor paling atas di setiap file tes. Database, cookie, dan jaringan diganti tiruan,
 * jadi `pnpm test` tidak pernah menyentuh Supabase walaupun .env berisi kredensial asli.
 */
import Module from "node:module";

Object.assign(process.env, {
  DATABASE_URL: "postgresql://test:test@127.0.0.1:1/test",
  DIRECT_URL: "postgresql://test:test@127.0.0.1:1/test",
  AUTH_SECRET: "rahasia-khusus-unit-test-0123456789",
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  GOSEND_FLAT_FEE: "",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (args: any) => unknown;

/** Jawaban database tiruan, mis. db["user.findUnique"] = () => ({ ... }). Query lain dianggap error. */
export let db: Record<string, Handler> = {};
export let dbCalls: string[] = [];
export let cookieJar: Record<string, string> = {};

export function resetFakes() {
  db = {};
  dbCalls = [];
  cookieJar = {};
}

async function run(name: string, args: unknown) {
  dbCalls.push(name);
  if (!db[name]) throw new Error(`Query tak terduga di unit test: ${name}`);
  return db[name](args);
}

export const fakePrisma: Record<string, unknown> = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === "$transaction") {
        return async (work: unknown) =>
          typeof work === "function" ? work(fakePrisma) : Promise.all(work as Promise<unknown>[]);
      }
      if (model.startsWith("$")) {
        return (_sql: unknown, ...values: unknown[]) => run(model, values);
      }
      return new Proxy({}, { get: (_t, method: string) => (args: unknown) => run(`${model}.${method}`, args) });
    },
  }
);
(globalThis as Record<string, unknown>).prisma = fakePrisma;

globalThis.fetch = async (input) => {
  throw new Error(`Akses jaringan diblokir di unit test: ${String(input)}`);
};

const fakeModules: Record<string, unknown> = {
  "next/headers": {
    cookies: async () => ({
      get: (name: string) => (name in cookieJar ? { name, value: cookieJar[name] } : undefined),
      set: (name: string, value: string) => {
        cookieJar[name] = value;
      },
    }),
    headers: async () => new Headers(),
  },
  "next/cache": {
    unstable_cache: (fn: unknown) => fn,
    revalidateTag: () => {},
    revalidatePath: () => {},
  },
};
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = function (id, ...rest) {
  return fakeModules[id] ?? originalLoad.call(this, id, ...rest);
};
