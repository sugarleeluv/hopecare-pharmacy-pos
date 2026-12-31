import { cookieJar, db } from "./setup";
import {
  SESSION_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  isStaffRole,
  signSessionToken,
  type UserRole,
} from "@/lib/session-token";

/** Login tiruan: cookie bertanda tangan sah + baris user yang cocok di database tiruan. */
export async function loginAs(role: UserRole, dbUser: Record<string, unknown> = {}) {
  const user = {
    id: `user-${role}`,
    name: `Uji ${role}`,
    email: `${role}@test.id`,
    role,
    branchId: isStaffRole(role) ? "b1" : null,
    isActive: true,
    tokenVersion: 0,
    ...dbUser,
  };
  const token = await signSessionToken({
    userId: user.id, name: user.name, email: user.email, role, branchId: user.branchId as string | null, tokenVersion: 0,
  });
  cookieJar[isStaffRole(role) ? STAFF_SESSION_COOKIE_NAME : SESSION_COOKIE_NAME] = token;
  db["user.findUnique"] = () => user;
  return token;
}
