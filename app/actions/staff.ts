"use server";

import { z } from "zod";
import { ANNUAL_PASS, type Membership } from "@/lib/membership";
import { getMembership } from "@/lib/membership-server";
import { MAX_POINTS, MIN_POINTS, THAI_PHONE_REGEX } from "@/lib/constants";
import {
  clearStaffSession,
  createStaffSession,
  isStaffAuthenticated,
  verifyPinInput,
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
  billAmount: z
    .number()
    .nonnegative("ยอดบิลต้องไม่ติดลบ")
    .nullable()
    .optional(),
  note: z.string().trim().max(200, "หมายเหตุยาวเกินไป").nullable().optional(),
});

export async function verifyStaffPin(
  pin: string
): Promise<ActionResponse<null>> {
  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "รหัส PIN ไม่ถูกต้อง",
    };
  }

  try {
    if (!verifyPinInput(parsed.data)) {
      return {
        success: false,
        error: "รหัสพนักงานไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
      };
    }

    await createStaffSession();
    return { success: true, data: null };
  } catch {
    return {
      success: false,
      error: "ไม่สามารถตรวจสอบรหัสพนักงานได้ กรุณาตรวจสอบการตั้งค่าเซิร์ฟเวอร์",
    };
  }
}

export async function logoutStaff(): Promise<ActionResponse<null>> {
  await clearStaffSession();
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
      data: { ...data, membership: await getMembership(data.id) },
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
  billAmount?: number | null;
  note?: string | null;
}): Promise<ActionResponse<AddMemberPointsResult>> {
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
    const { data, error } = await supabaseAdmin.rpc("add_member_points", {
      p_member_id: parsed.data.memberId,
      p_points: parsed.data.points,
      p_bill_amount: parsed.data.billAmount ?? null,
      p_note:
        parsed.data.note && parsed.data.note.length > 0
          ? parsed.data.note
          : null,
    });

    if (error) {
      return {
        success: false,
        error: "ไม่สามารถเพิ่มแต้มได้ กรุณาลองใหม่อีกครั้ง",
      };
    }

    const result = Array.isArray(data)
      ? (data[0] as AddMemberPointsResult | undefined)
      : (data as AddMemberPointsResult | null);

    if (!result) {
      return {
        success: false,
        error: "ไม่ได้รับผลลัพธ์การอัปเดตแต้มจากฐานข้อมูล",
      };
    }

    return {
      success: true,
      data: result,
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
