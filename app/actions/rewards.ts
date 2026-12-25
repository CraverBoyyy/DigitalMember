"use server";

import { z } from "zod";
import { TIERS } from "@/lib/membership";
import { isAdminAuthenticated } from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ActionResponse } from "@/types/database";
import type { Reward } from "@/types/rewards";

const DENIED = { success: false as const, error: "กรุณายืนยัน PIN เจ้าของร้านอีกครั้ง" };
const FAILED = {
  success: false as const,
  error: "ทำรายการไม่สำเร็จ กรุณาตรวจว่ารัน migration 003 แล้ว",
};

const rewardSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "กรุณาตั้งชื่อ Reward").max(80),
  discount_type: z.enum(["percent", "baht"]),
  discount_value: z.number().positive("กรุณาระบุส่วนลด").max(100000),
  tiers: z
    .array(z.number().int().min(0).max(TIERS.length - 1))
    .min(1, "เลือกระดับบัตรอย่างน้อย 1 ระดับ"),
  usage_limit: z.number().int().positive().nullable(),
  points_cost: z.number().int().min(0),
  expires_on: z.string().date().nullable(),
  active: z.boolean(),
}).refine((r) => r.discount_type !== "percent" || r.discount_value <= 100, {
  message: "ส่วนลดต้องไม่เกิน 100%",
});

export async function getRewardSettings(): Promise<
  ActionResponse<{ rewards: Reward[] }>
> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const db = getSupabaseAdmin();
  const rewards = await db.from("rewards").select("*").order("created_at");
  if (rewards.error) return FAILED;
  return { success: true, data: { rewards: rewards.data as Reward[] } };
}

/** มี id = แก้ไข, ไม่มี = สร้างใหม่ */
export async function saveReward(input: z.input<typeof rewardSchema>): Promise<ActionResponse<null>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = rewardSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  }
  const { error } = await getSupabaseAdmin().from("rewards").upsert(parsed.data);
  return error ? FAILED : { success: true, data: null };
}
