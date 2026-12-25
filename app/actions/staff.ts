"use server";

import { z } from "zod";
import {
  ANNUAL_PASS,
  getDiscountPercent,
  SPEND_THRESHOLDS,
  type Membership,
} from "@/lib/membership";
import { getMemberRewards } from "@/lib/rewards-server";
import { getMembership } from "@/lib/membership-server";
import { MAX_POINTS, MIN_POINTS, THAI_PHONE_REGEX } from "@/lib/constants";
import {
  clearSession,
  createSession,
  isStaffAuthenticated,
  verifyPinInput,
  type Role,
} from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type {
  ActionResponse,
  AddMemberPointsResult,
  Member,
  MemberWithMembership,
} from "@/types/database";

const pinSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{6}$/, "กรุณากรอกรหัส PIN ตัวเลข 6 หลัก");

const searchQuerySchema = z
  .string()
  .trim()
  .min(1, "กรุณากรอกเบอร์โทรศัพท์หรือรหัสสมาชิก");

const earnPointsSchema = z.object({
  memberId: z.string().uuid("รหัสอ้างอิงสมาชิกไม่ถูกต้อง"),
  points: z
    .number()
    .int("จำนวนแต้มต้องเป็นจำนวนเต็ม")
    .min(MIN_POINTS, `จำนวนแต้มต้องอยู่ระหว่าง ${MIN_POINTS} ถึง ${MAX_POINTS} แต้ม`)
    .max(MAX_POINTS, `จำนวนแต้มต้องอยู่ระหว่าง ${MIN_POINTS} ถึง ${MAX_POINTS} แต้ม`),
  // ยอดก่อนส่วนลด — บังคับกรอก เพราะใช้คิดระดับสมาชิก
  billAmount: z
    .number({ invalid_type_error: "กรุณากรอกยอดบิล" })
    .positive("กรุณากรอกยอดบิล")
    .max(100000, "ยอดบิลสูงผิดปกติ กรุณาตรวจสอบ"),
  note: z.string().trim().max(200, "หมายเหตุยาวเกินไป").nullable().optional(),
  rewardId: z.string().uuid().nullable().optional(),
});

export async function verifyStaffPin(
  pin: string,
  role: Role = "staff"
): Promise<ActionResponse<null>> {
  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "รหัส PIN ไม่ถูกต้อง",
    };
  }

  try {
    if ((role !== "staff" && role !== "admin") || !verifyPinInput(parsed.data, role)) {
      return {
        success: false,
        error: "รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
      };
    }

    await createSession(role);
    return { success: true, data: null };
  } catch {
    return {
      success: false,
      error: "ไม่สามารถตรวจสอบรหัสพนักงานได้ กรุณาตรวจสอบการตั้งค่าเซิร์ฟเวอร์",
    };
  }
}

export async function logoutStaff(role: Role = "staff"): Promise<ActionResponse<null>> {
  await clearSession(role === "admin" ? "admin" : "staff");
  return { success: true, data: null };
}

export async function findMemberForStaff(
  query: string
): Promise<ActionResponse<MemberWithMembership>> {
  const authenticated = await isStaffAuthenticated();
  if (!authenticated) {
    return {
      success: false,
      error: "เซสชันพนักงานหมดอายุ กรุณากรอกรหัส PIN ใหม่อีกครั้ง",
    };
  }

  const parsed = searchQuerySchema.safeParse(query);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "คำค้นหาไม่ถูกต้อง",
    };
  }

  const trimmed = parsed.data;
  const digitsOnly = trimmed.replace(/\D/g, "");

  try {
    const supabaseAdmin = getSupabaseAdmin();
    let memberQuery = supabaseAdmin.from("members").select("*");

    if (THAI_PHONE_REGEX.test(digitsOnly)) {
      memberQuery = memberQuery.eq("phone_number", digitsOnly);
    } else {
      memberQuery = memberQuery.ilike("member_code", trimmed);
    }

    const { data, error } = await memberQuery.maybeSingle<Member>();

    if (error) {
      return {
        success: false,
        error: "เกิดข้อผิดพลาดในการค้นหาสมาชิก",
      };
    }

    if (!data) {
      return {
        success: false,
        error: "ไม่พบข้อมูลสมาชิก กรุณาตรวจสอบเบอร์โทรหรือรหัสสมาชิก",
      };
    }

    return {
      success: true,
      data: {
        ...data,
        membership: await getMembership(data.id),
        rewards: await getMemberRewards(data.id),
      },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("SUPABASE_SERVICE_ROLE_KEY")
        ? err.message
        : "ไม่สามารถเชื่อมต่อฐานข้อมูลสมาชิกได้";
    return { success: false, error: message };
  }
}

export async function earnMemberPoints(input: {
  memberId: string;
  points: number;
  billAmount: number;
  note?: string | null;
  rewardId?: string | null;
}): Promise<
  ActionResponse<
    AddMemberPointsResult & { paid: number; reward_used: boolean; membership: Membership | null }
  >
> {
  const authenticated = await isStaffAuthenticated();
  if (!authenticated) {
    return {
      success: false,
      error: "เซสชันพนักงานหมดอายุ กรุณากรอกรหัส PIN ใหม่อีกครั้ง",
    };
  }

  const parsed = earnPointsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการให้แต้มไม่ถูกต้อง",
    };
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    // ส่วนลดคิดที่ server และบันทึกยอดที่จ่ายจริง
    const before = await getMembership(parsed.data.memberId);
    if (!before) {
      return {
        success: false,
        error: "โหลดระดับสมาชิกไม่ได้ กรุณาตรวจว่ารัน migration ครบแล้ว",
      };
    }
    // ส่วนลด แต้ม และการตัดสิทธิ์ Reward ทำใน transaction เดียวที่ฐานข้อมูล
    const { data, error } = await supabaseAdmin.rpc("record_sale", {
      p_member_id: parsed.data.memberId,
      p_points: parsed.data.points,
      p_bill: parsed.data.billAmount,
      p_card_percent: getDiscountPercent(before),
      p_note: parsed.data.note || null,
      p_reward_id: parsed.data.rewardId ?? null,
      p_thresholds: SPEND_THRESHOLDS,
    });

    if (error) {
      const message = error.message.includes("not_enough_points")
        ? "แต้มไม่พอสำหรับ Reward นี้"
        : error.message.includes("reward_not_available")
          ? "Reward นี้ใช้ไม่ได้แล้ว กรุณาค้นหาสมาชิกใหม่"
          : "ไม่สามารถบันทึกรายการได้ กรุณาตรวจว่ารัน migration 003 แล้ว";
      return { success: false, error: message };
    }

    return {
      success: true,
      data: {
        ...(data as AddMemberPointsResult & { paid: number; reward_used: boolean }),
        membership: await getMembership(parsed.data.memberId),
      },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("SUPABASE_SERVICE_ROLE_KEY")
        ? err.message
        : "เกิดข้อผิดพลาดในการบันทึกแต้มสะสม";
    return { success: false, error: message };
  }
}

/** บันทึกการขายบัตรรายปีหลังพนักงานรับเงินแล้ว (paymentRef เดิมจะไม่เปิดซ้ำ) */
export async function sellAnnualPass(input: {
  memberId: string;
  paymentRef: string;
}): Promise<ActionResponse<Membership>> {
  if (!(await isStaffAuthenticated())) {
    return {
      success: false,
      error: "เซสชันพนักงานหมดอายุ กรุณากรอกรหัส PIN ใหม่อีกครั้ง",
    };
  }

  const parsed = z
    .object({ memberId: z.string().uuid(), paymentRef: z.string().min(8).max(100) })
    .safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "ข้อมูลการขายบัตรไม่ถูกต้อง" };
  }

  try {
    // ราคาและจำนวนวันกำหนดจาก server เท่านั้น
    const { error } = await getSupabaseAdmin().rpc("activate_annual_pass", {
      p_member_id: parsed.data.memberId,
      p_payment_ref: parsed.data.paymentRef,
      p_amount: ANNUAL_PASS.priceBaht,
      p_days: ANNUAL_PASS.days,
    });
    if (error) {
      return { success: false, error: "เปิดบัตรรายปีไม่สำเร็จ กรุณาลองใหม่" };
    }
  } catch {
    return { success: false, error: "ไม่สามารถเชื่อมต่อฐานข้อมูลได้" };
  }

  const membership = await getMembership(parsed.data.memberId);
  if (!membership) {
    return { success: false, error: "เปิดบัตรแล้ว แต่โหลดข้อมูลไม่สำเร็จ กรุณาค้นหาสมาชิกใหม่" };
  }
  return { success: true, data: membership };
}
