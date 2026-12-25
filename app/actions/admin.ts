"use server";

import { getBangkokStartOfDayIso } from "@/lib/format";
import { TIERS } from "@/lib/membership";
import { getYearPoints } from "@/lib/membership-server";
import { isStaffAuthenticated } from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type {
  ActionResponse,
  OwnerOverviewData,
  RecentMemberRow,
} from "@/types/database";

async function getMembershipStats(): Promise<OwnerOverviewData["membershipStats"]> {
  const supabaseAdmin = getSupabaseAdmin();
  const now = new Date().toISOString();
  const [countsRes, passesRes] = await Promise.all([
    supabaseAdmin.rpc("tier_member_counts", {
      p_thresholds: TIERS.map((t) => t.minPoints),
    }),
    // บัตรที่ครอบคลุมเวลานี้ (สมาชิกหนึ่งคนมีได้ใบเดียว ณ ช่วงเวลาหนึ่ง)
    supabaseAdmin
      .from("annual_passes")
      .select("id", { count: "exact", head: true })
      .lte("starts_at", now)
      .gt("ends_at", now),
  ]);
  if (countsRes.error || passesRes.error) return null;

  const rows = countsRes.data as { tier_index: number; member_count: number }[];
  return {
    tierCounts: TIERS.map((_, i) =>
      Number(rows.find((r) => r.tier_index === i)?.member_count ?? 0)
    ),
    activePasses: passesRes.count ?? 0,
  };
}

export async function getOwnerOverview(): Promise<
  ActionResponse<OwnerOverviewData>
> {
  const authenticated = await isStaffAuthenticated();
  if (!authenticated) {
    return {
      success: false,
      error: "กรุณายืนยันรหัสพนักงานก่อนเข้าดูภาพรวมร้าน",
    };
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const startOfDayIso = getBangkokStartOfDayIso();

    const [membersCountRes, todayLogsRes, recentMembersRes] = await Promise.all([
      supabaseAdmin
        .from("members")
        .select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("point_logs")
        .select("points_added")
        .gte("created_at", startOfDayIso),
      supabaseAdmin
        .from("members")
        .select(
          "id, display_name, avatar_url, phone_number, member_code, total_points, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<RecentMemberRow[]>(),
    ]);

    if (
      membersCountRes.error ||
      todayLogsRes.error ||
      recentMembersRes.error
    ) {
      return {
        success: false,
        error: "ไม่สามารถดึงข้อมูลสรุปร้านได้ กรุณาลองใหม่อีกครั้ง",
      };
    }

    const todayLogs = todayLogsRes.data ?? [];
    const recentMembers = recentMembersRes.data ?? [];
    const membershipStats = await getMembershipStats();
    const yearPoints = membershipStats
      ? await getYearPoints(recentMembers.map((m) => m.id))
      : null;
    const pointsIssuedToday = todayLogs.reduce(
      (sum, row) => sum + (Number(row.points_added) || 0),
      0
    );

    return {
      success: true,
      data: {
        totalMembers: membersCountRes.count ?? 0,
        pointsIssuedToday,
        scanTransactionsToday: todayLogs.length,
        recentMembers: yearPoints
          ? recentMembers.map((m) => ({ ...m, year_points: yearPoints.get(m.id) ?? 0 }))
          : recentMembers,
        membershipStats,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("SUPABASE_SERVICE_ROLE_KEY")
        ? err.message
        : "ไม่สามารถเชื่อมต่อฐานข้อมูลสำหรับภาพรวมร้านได้";
    return { success: false, error: message };
  }
}
