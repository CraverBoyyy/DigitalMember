"use server";

import { z } from "zod";
import { THAI_PHONE_REGEX } from "@/lib/constants";
import { TIERS } from "@/lib/membership";
import { isAdminAuthenticated } from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ActionResponse } from "@/types/database";
import type { LoyaltyCardType, Reward } from "@/types/rewards";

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

const cardTypeSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "กรุณาตั้งชื่อบัตร").max(80),
  price_baht: z.number().min(0),
  discount_percent: z.number().int().min(0).max(100),
  days: z.number().int().positive("อายุบัตรต้องมากกว่า 0 วัน").max(3650),
  active: z.boolean(),
});

export async function getRewardSettings(): Promise<
  ActionResponse<{ rewards: Reward[]; cardTypes: LoyaltyCardType[] }>
> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const db = getSupabaseAdmin();
  const [rewards, cardTypes] = await Promise.all([
    db.from("rewards").select("*").order("created_at"),
    db.from("loyalty_card_types").select("*").order("created_at"),
  ]);
  if (rewards.error || cardTypes.error) return FAILED;
  return {
    success: true,
    data: {
      rewards: rewards.data as Reward[],
      cardTypes: cardTypes.data as LoyaltyCardType[],
    },
  };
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

export async function saveCardType(
  input: z.input<typeof cardTypeSchema>
): Promise<ActionResponse<null>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = cardTypeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  }
  const { error } = await getSupabaseAdmin().from("loyalty_card_types").upsert(parsed.data);
  return error ? FAILED : { success: true, data: null };
}

export async function findMemberForGrant(
  query: string
): Promise<ActionResponse<{ id: string; display_name: string; member_code: string }>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z.string().trim().min(1).max(30).safeParse(query);
  if (!parsed.success) return { success: false, error: "กรอกเบอร์โทรหรือรหัสสมาชิก" };

  const digits = parsed.data.replace(/\D/g, "");
  const base = getSupabaseAdmin().from("members").select("id, display_name, member_code");
  const { data, error } = await (THAI_PHONE_REGEX.test(digits)
    ? base.eq("phone_number", digits)
    : base.eq("member_code", parsed.data.toUpperCase())
  ).maybeSingle<{ id: string; display_name: string; member_code: string }>();
  if (error || !data) return { success: false, error: "ไม่พบสมาชิก" };
  return { success: true, data };
}

/** บันทึกหลังรับเงินที่หน้าร้านแล้ว */
export async function grantLoyaltyCard(input: {
  memberId: string;
  typeId: string;
  ref: string;
}): Promise<ActionResponse<{ endsAt: string }>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z
    .object({
      memberId: z.string().uuid(),
      typeId: z.string().uuid(),
      ref: z.string().min(8).max(100),
    })
    .safeParse(input);
  if (!parsed.success) return { success: false, error: "ข้อมูลไม่ถูกต้อง" };

  const { data, error } = await getSupabaseAdmin().rpc("grant_loyalty_card", {
    p_member_id: parsed.data.memberId,
    p_type_id: parsed.data.typeId,
    p_ref: parsed.data.ref,
  });
  return error ? FAILED : { success: true, data: { endsAt: data as string } };
}
