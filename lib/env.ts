import { z } from "zod";

/**
 * Client-safe public environment values.
 * Uses literal `process.env.NEXT_PUBLIC_*` accesses so Next.js can inline them.
 */
export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  liffId: process.env.NEXT_PUBLIC_LIFF_ID ?? "",
  mockLiff: process.env.NEXT_PUBLIC_MOCK_LIFF === "true",
  shopName: process.env.NEXT_PUBLIC_SHOP_NAME?.trim() || "Bean & Brew Cafe",
} as const;

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url("กรุณาตั้งค่า NEXT_PUBLIC_SUPABASE_URL ให้ถูกต้อง"),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, "กรุณาตั้งค่า SUPABASE_SERVICE_ROLE_KEY"),
  STAFF_PIN: z
    .string()
    .regex(/^[0-9]{6}$/, "STAFF_PIN ต้องเป็นตัวเลข 6 หลัก"),
  ADMIN_PIN: z
    .string()
    .regex(/^[0-9]{6}$/, "ADMIN_PIN ต้องเป็นตัวเลข 6 หลัก")
    .optional()
    .or(z.literal("")),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Lazily validates server-only environment variables at runtime.
 */
export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    STAFF_PIN: process.env.STAFF_PIN,
    ADMIN_PIN: process.env.ADMIN_PIN,
  });
}
