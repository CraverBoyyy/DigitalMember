"use server";

import { z } from "zod";
import { TIERS } from "@/lib/membership";
import { isAdminAuthenticated } from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ActionResponse, Member } from "@/types/database";

const DENIED = { success: false as const, error: "กรุณายืนยัน PIN เจ้าของร้านอีกครั้ง" };
const NEED_SQL = "ทำรายการไม่สำเร็จ กรุณาตรวจว่ารัน migration 005 แล้ว";
const tierSchema = z.number().int().min(0).max(TIERS.length - 1);

export type LoyaltyMember = Pick<Member, "id" | "display_name" | "phone_number" | "member_code"> & {
  endsAt: string;
};

export async function getLoyaltyMembers(): Promise<ActionResponse<LoyaltyMember[]>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const { data, error } = await getSupabaseAdmin()
    .from("annual_passes")
    .select("ends_at, members(id, display_name, phone_number, member_code)")
    .order("ends_at", { ascending: false })
    .limit(1000);
  if (error) return { success: false, error: "โหลดรายชื่อไม่สำเร็จ กรุณาตรวจว่ารัน migration 001 แล้ว" };
  // เรียงจากวันหมดอายุไกลสุด จึงเก็บใบแรกของแต่ละคน
  const byId = new Map<string, LoyaltyMember>();
  for (const row of data) {
    const m = row.members as unknown as Omit<LoyaltyMember, "endsAt">;
    if (!byId.has(m.id)) byId.set(m.id, { ...m, endsAt: row.ends_at as string });
  }
  return { success: true, data: [...byId.values()] };
}

export async function deleteMember(memberId: string): Promise<ActionResponse<null>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  if (!z.string().uuid().safeParse(memberId).success) return { success: false, error: "ข้อมูลไม่ถูกต้อง" };
  const { error } = await getSupabaseAdmin().rpc("delete_member", { p_member_id: memberId });
  return error ? { success: false, error: NEED_SQL } : { success: true, data: null };
}

export async function getTierOverride(
  memberId: string
): Promise<ActionResponse<{ tier: number; expires_on: string | null } | null>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const { data, error } = await getSupabaseAdmin()
    .from("member_tier_overrides")
    .select("tier, expires_on")
    .eq("member_id", memberId)
    .maybeSingle<{ tier: number; expires_on: string | null }>();
  return error ? { success: false, error: NEED_SQL } : { success: true, data };
}

/** tier = null คือกลับไปคิดระดับอัตโนมัติ */
export async function setTierOverride(input: {
  memberId: string;
  tier: number | null;
  expiresOn: string | null;
}): Promise<ActionResponse<null>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z
    .object({ memberId: z.string().uuid(), tier: tierSchema.nullable(), expiresOn: z.string().date().nullable() })
    .safeParse(input);
  if (!parsed.success) return { success: false, error: "ข้อมูลไม่ถูกต้อง" };
  const { memberId, tier, expiresOn } = parsed.data;
  const table = getSupabaseAdmin().from("member_tier_overrides");
  const { error } =
    tier === null
      ? await table.delete().eq("member_id", memberId)
      : await table.upsert({ member_id: memberId, tier, expires_on: expiresOn, updated_at: new Date().toISOString() });
  return error ? { success: false, error: NEED_SQL } : { success: true, data: null };
}

export async function saveTierBenefits(tier: number, benefits: string): Promise<ActionResponse<null>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z.object({ tier: tierSchema, benefits: z.string().trim().max(1000) }).safeParse({ tier, benefits });
  if (!parsed.success) return { success: false, error: "ข้อความยาวเกินไป" };
  const { error } = await getSupabaseAdmin().from("tier_benefits").upsert(parsed.data);
  return error ? { success: false, error: NEED_SQL } : { success: true, data: null };
}

/** ลูกค้าอ่านได้ (ไม่มีข้อมูลส่วนตัว) */
export async function getTierBenefits(): Promise<Record<number, string>> {
  const { data } = await getSupabaseAdmin().from("tier_benefits").select("tier, benefits");
  return Object.fromEntries((data ?? []).map((r) => [r.tier as number, r.benefits as string]));
}
