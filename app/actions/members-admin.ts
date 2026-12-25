"use server";

import { z } from "zod";
import { THAI_PHONE_REGEX } from "@/lib/constants";
import { ANNUAL_PASS } from "@/lib/membership";
import { isAdminAuthenticated } from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ActionResponse, Member } from "@/types/database";

const DENIED = { success: false as const, error: "กรุณายืนยัน PIN เจ้าของร้านอีกครั้ง" };

export async function searchMembers(query: string): Promise<ActionResponse<Member[]>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  // ตัดอักขระที่มีความหมายพิเศษใน filter ของ PostgREST
  const q = String(query).replace(/[,()%*\\"']/g, "").trim().slice(0, 50);
  let request = getSupabaseAdmin().from("members").select("*").order("created_at", { ascending: false }).limit(20);
  if (q) request = request.or(`display_name.ilike.%${q}%,phone_number.ilike.%${q}%,member_code.ilike.%${q}%`);
  const { data, error } = await request;
  if (error) return { success: false, error: "ค้นหาไม่สำเร็จ" };
  return { success: true, data: data as Member[] };
}

export async function updateMember(input: {
  id: string;
  displayName: string;
  phoneNumber: string;
}): Promise<ActionResponse<Member>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z
    .object({
      id: z.string().uuid(),
      displayName: z.string().trim().min(1, "กรุณาระบุชื่อ").max(100),
      phoneNumber: z.string().trim().regex(THAI_PHONE_REGEX, "เบอร์โทรต้องเป็น 10 หลัก"),
    })
    .safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  const { data, error } = await getSupabaseAdmin()
    .from("members")
    .update({
      display_name: parsed.data.displayName,
      phone_number: parsed.data.phoneNumber,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single<Member>();
  if (error) return { success: false, error: error.code === "23505" ? "เบอร์นี้ถูกใช้แล้ว" : "บันทึกไม่สำเร็จ" };
  return { success: true, data };
}

export async function adjustPoints(input: {
  memberId: string;
  delta: number;
  reason: string;
}): Promise<ActionResponse<number>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z
    .object({
      memberId: z.string().uuid(),
      delta: z.number().int().min(-100000).max(100000).refine((n) => n !== 0, "จำนวนแต้มต้องไม่เป็น 0"),
      reason: z.string().trim().min(1, "กรุณาระบุเหตุผล").max(200),
    })
    .safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  const { data, error } = await getSupabaseAdmin().rpc("adjust_points", {
    p_member_id: parsed.data.memberId,
    p_delta: parsed.data.delta,
    p_reason: parsed.data.reason,
  });
  if (error) {
    return {
      success: false,
      error: error.message.includes("not_enough_points") ? "แต้มติดลบไม่ได้" : "ไม่สำเร็จ กรุณาตรวจว่ารัน migration 004 แล้ว",
    };
  }
  return { success: true, data: data as number };
}

/** เจ้าของร้านเปิด/ต่ออายุ Loyalty Card (บัตรรายปี) หลังรับเงินแล้ว */
export async function grantLoyaltyMember(input: {
  memberId: string;
  ref: string;
}): Promise<ActionResponse<string>> {
  if (!(await isAdminAuthenticated())) return DENIED;
  const parsed = z.object({ memberId: z.string().uuid(), ref: z.string().min(8).max(100) }).safeParse(input);
  if (!parsed.success) return { success: false, error: "ข้อมูลไม่ถูกต้อง" };
  const { data, error } = await getSupabaseAdmin().rpc("activate_annual_pass", {
    p_member_id: parsed.data.memberId,
    p_payment_ref: parsed.data.ref,
    p_amount: ANNUAL_PASS.priceBaht,
    p_days: ANNUAL_PASS.days,
  });
  return error ? { success: false, error: "เปิดบัตรไม่สำเร็จ" } : { success: true, data: data as string };
}
