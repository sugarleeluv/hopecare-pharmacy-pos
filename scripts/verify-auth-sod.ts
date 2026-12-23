import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { signSessionToken, verifySessionToken, isStaffRole } from "@/lib/session-token";

async function run() {
  const expectedCredentials = [
    { email: "eka.aprilia@hopecare.id", pass: "Owner#2026", role: "super_admin", staff: true },
    { email: "nadia.apoteker@hopecare.id", pass: "AptSmg#2026", role: "pharmacist", staff: true },
    { email: "ajeng.kasir@hopecare.id", pass: "KasirSmg#2026", role: "cashier_admin", staff: true },
    { email: "dimas.apoteker@hopecare.id", pass: "AptBym#2026", role: "pharmacist", staff: true },
    { email: "ela.kasir@hopecare.id", pass: "KasirBym#2026", role: "cashier_admin", staff: true },
    { email: "ratna.apoteker@hopecare.id", pass: "AptYk#2026", role: "pharmacist", staff: true },
    { email: "kasir.yk@hopecare.id", pass: "KasirYk#2026", role: "cashier_admin", staff: true },
    { email: "hendra.darmadi@gmail.com", pass: "Pasien#2026", role: "customer", staff: false },
  ];

  for (const cred of expectedCredentials) {
    const user = await prisma.user.findUnique({ where: { email: cred.email } });
    if (!user) throw new Error(`Missing seeded user: ${cred.email}`);
    if (user.role !== cred.role) throw new Error(`Role mismatch for ${cred.email}`);
    if (!(await verifyPassword(cred.pass, user.passwordHash))) {
      throw new Error(`Password verify failed for ${cred.email}`);
    }
    if (await verifyPassword("WrongPass!", user.passwordHash)) {
      throw new Error(`Wrong password unexpectedly passed for ${cred.email}`);
    }
    if (isStaffRole(user.role) !== cred.staff) {
      throw new Error(`Staff role classification failed for ${cred.email}`);
    }
  }
  console.log("[PASS] All 8 updated company & customer accounts verified with scrypt hashes");

  const owner = await prisma.user.findUniqueOrThrow({ where: { email: "eka.aprilia@hopecare.id" } });
  const token = await signSessionToken({
    userId: owner.id,
    name: owner.name,
    email: owner.email,
    role: "super_admin",
    branchId: null,
  });
  const verified = await verifySessionToken(token);
  if (!verified || verified.email !== "eka.aprilia@hopecare.id" || verified.role !== "super_admin") {
    throw new Error("Valid session token failed verification");
  }
  const tampered = await verifySessionToken(token.slice(0, -3) + "xxx");
  if (tampered !== null) {
    throw new Error("Tampered session token was NOT rejected!");
  }
  console.log("[PASS] HMAC-SHA256 session token signing & tamper rejection verified");
}

run()
  .catch((e) => {
    console.error("[FAIL]", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
