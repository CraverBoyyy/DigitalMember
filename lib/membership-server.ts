import "server-only";

import type { Membership } from "@/lib/membership";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function getYearPoints(memberIds: string[]): Promise<Map<string, number>> {
  const { data, error } = await getSupabaseAdmin().rpc("members_year_points", {
    p_member_ids: memberIds,
  });
  if (error) throw error;
  return new Map(
    (data as { member_id: string; year_points: number }[]).map((r) => [
      r.member_id,
      Number(r.year_points),
    ])
  );
}

/** คืน null หากอ่านไม่ได้ (เช่น ยังไม่ได้รัน migration) เพื่อให้ระบบสะสมแต้มเดิมยังใช้ได้ */
export async function getMembership(memberId: string): Promise<Membership | null> {
  try {
    const now = new Date().toISOString();
    const [points, pass] = await Promise.all([
      getYearPoints([memberId]),
      // บัตรที่ต่ออายุล่วงหน้าเริ่มต่อจากใบเดิม จึงดูจากวันหมดอายุที่ไกลที่สุด
      getSupabaseAdmin()
        .from("annual_passes")
        .select("ends_at")
        .eq("member_id", memberId)
        .gt("ends_at", now)
        .order("ends_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ ends_at: string }>(),
    ]);
    if (pass.error) throw pass.error;
    return {
      yearPoints: points.get(memberId) ?? 0,
      passEndsAt: pass.data?.ends_at ?? null,
    };
  } catch (err) {
    console.error("getMembership failed", err);
    return null;
  }
}
