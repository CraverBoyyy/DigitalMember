import "server-only";

import crypto from "crypto";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE_NAME,
  STAFF_COOKIE_NAME,
  STAFF_SESSION_MAX_AGE,
} from "@/lib/constants";
import { getServerEnv } from "@/lib/env";

export type Role = "staff" | "admin";

const COOKIE_NAMES: Record<Role, string> = {
  staff: STAFF_COOKIE_NAME,
  admin: ADMIN_COOKIE_NAME,
};

/** คืน null หาก admin ยังไม่ได้ตั้ง PIN หรือ PIN ซ้ำกับพนักงาน */
function getPin(role: Role): string | null {
  const env = getServerEnv();
  if (role === "staff") return env.STAFF_PIN;
  return env.ADMIN_PIN && env.ADMIN_PIN !== env.STAFF_PIN ? env.ADMIN_PIN : null;
}

function sign(role: Role, pin: string, payload: string): string {
  // Derive a dedicated HMAC key per role from server-only secrets
  const key = crypto
    .createHash("sha256")
    .update(`${role}-session:${pin}:${getServerEnv().SUPABASE_SERVICE_ROLE_KEY}`)
    .digest("hex");
  return crypto.createHmac("sha256", key).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Performs a constant-time comparison of the submitted 6-digit PIN.
 */
export function verifyPinInput(pin: string, role: Role = "staff"): boolean {
  const expected = getPin(role);
  return expected !== null && safeEqual(pin, expected);
}

/**
 * Sets an httpOnly signed cookie valid for 8 hours.
 */
export async function createSession(role: Role): Promise<void> {
  const pin = getPin(role);
  if (!pin) throw new Error("PIN not configured");
  const payload = String(Date.now() + STAFF_SESSION_MAX_AGE * 1000);
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAMES[role], `${payload}.${sign(role, pin, payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: getServerEnv().NODE_ENV === "production",
    path: "/",
    maxAge: STAFF_SESSION_MAX_AGE,
  });
}

export async function clearSession(role: Role): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAMES[role]);
}

async function isAuthenticated(role: Role): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const [payload, sig, extra] = (cookieStore.get(COOKIE_NAMES[role])?.value ?? "").split(".");
    const pin = getPin(role);
    if (!pin || !sig || extra !== undefined) return false;
    if (!(Date.now() <= Number(payload))) return false;
    return safeEqual(sig, sign(role, pin, payload));
  } catch {
    return false;
  }
}

export const isStaffAuthenticated = () => isAuthenticated("staff");
export const isAdminAuthenticated = () => isAuthenticated("admin");
