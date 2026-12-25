"use server";

import { z } from "zod";
import { THAI_PHONE_REGEX } from "@/lib/constants";
import type { Membership } from "@/lib/membership";
import { getMemberRewards } from "@/lib/rewards-server";
import type { MemberReward } from "@/types/rewards";
import { getMemberItems } from "@/lib/items-server";
import type { MemberItems } from "@/types/items";
import { getMembership } from "@/lib/membership-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ActionResponse, Member, PointLog } from "@/types/database";

const lineUserIdSchema = z
  .string()
  .trim()
  .min(1, "ไม่พบข้อมูลบัญชี LINE");

const registerMemberSchema = z.object({
  lineUserId: z.string().trim().min(1, "ไม่พบข้อมูลบัญชี LINE"),
  displayName: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อที่แสดง")
    .max(100, "ชื่อยาวเกินไป"),
  avatarUrl: z.string().nullable().optional(),
  phoneNumber: z
    .string()
    .trim()
    .regex(THAI_PHONE_REGEX, "กรุณากรอกเบอร์โทรศัพท์มือถือ 10 หลักให้ถูกต้อง"),
});

export interface MemberWithLogs {
  member: Member | null;
  logs: PointLog[];
  membership: Membership | null;
  rewards: MemberReward[];
  items: MemberItems | null;
}

export async function checkOrGetMember(
  lineUserId: string
): Promise<ActionResponse<MemberWithLogs>> {
  const parsed = lineUserIdSchema.safeParse(lineUserId);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูล LINE ไม่ถูกต้อง",
    };
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: member, error: memberError } = await supabaseAdmin
      .from("members")
      .select("*")
      .eq("line_user_id", parsed.data)
      .maybeSingle<Member>();

    if (memberError) {
      return {
        success: false,
        error: "ไม่สามารถตรวจสอบข้อมูลสมาชิกได้ กรุณาลองใหม่อีกครั้ง",
      };
    }

    if (!member) {
      return {
        success: true,
        data: { member: null, logs: [], membership: null, rewards: [], items: null },
      };
    }

    const [membership, rewards, items] = await Promise.all([
      getMembership(member.id),
      getMemberRewards(member.id),
      getMemberItems(member.id),
    ]);

    const { data: logs, error: logsError } = await supabaseAdmin
      .from("point_logs")
      .select("*")
      .eq("member_id", member.id)
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<PointLog[]>();

    if (logsError) {
      return {
        success: true,
        data: { member, logs: [], membership, rewards, items },
      };
    }

    return {
      success: true,
      data: { member, logs: logs ?? [], membership, rewards, items },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("SUPABASE_SERVICE_ROLE_KEY")
        ? err.message
        : "เกิดข้อผิดพลาดในการเชื่อมต่อระบบสมาชิก";
    return { success: false, error: message };
  }
}

export async function registerMember(input: {
  lineUserId: string;
  displayName: string;
  avatarUrl?: string | null;
  phoneNumber: string;
}): Promise<ActionResponse<Member>> {
  const parsed = registerMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการสมัครไม่ถูกต้อง",
    };
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    // Do NOT pass member_code; PostgreSQL default generates MEM-XXXXXX
    const { data, error } = await supabaseAdmin
      .from("members")
      .insert({
        line_user_id: parsed.data.lineUserId,
        display_name: parsed.data.displayName,
        avatar_url: parsed.data.avatarUrl ?? null,
        phone_number: parsed.data.phoneNumber,
      })
      .select("*")
      .single<Member>();

    if (error) {
      if (error.code === "23505") {
        const detail = `${error.message} ${error.details ?? ""}`.toLowerCase();
        if (detail.includes("phone_number")) {
          return {
            success: false,
            error: "เบอร์โทรศัพท์นี้ถูกใช้งานแล้ว",
          };
        }
        if (detail.includes("line_user_id")) {
          return {
            success: false,
            error: "บัญชี LINE นี้เป็นสมาชิกอยู่แล้ว",
          };
        }
        return {
          success: false,
          error: "ข้อมูลสมาชิกนี้มีอยู่ในระบบแล้ว",
        };
      }

      return {
        success: false,
        error: "ไม่สามารถสมัครสมาชิกได้ กรุณาลองใหม่อีกครั้ง",
      };
    }

    return {
      success: true,
      data,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("SUPABASE_SERVICE_ROLE_KEY")
        ? err.message
        : "เกิดข้อผิดพลาดในการสมัครสมาชิก";
    return { success: false, error: message };
  }
}
