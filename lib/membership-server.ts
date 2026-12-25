import "server-only";

import { SPEND_THRESHOLDS, type Membership } from "@/lib/membership";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export interface MemberTier {
  member_id: string;
  start_tier: number;
  tier: number;
  year_spend: number;
}

export async function getMemberTiers(memberIds: string[]): Promise<Map<string, MemberTier>> {
  const { data, error } = await getSupabaseAdmin().rpc("member_tiers", {
    p_member_ids: memberIds,
    p_thresholds: SPEND_THRESHOLDS,
  });
  if (error) throw error;
  return new Map((data as MemberTier[]).map((r) => [r.member_id, r]));
}

/** คืน null หากอ่านไม่ได้ (เช่น ยังไม่ได้รัน migration) เพื่อให้ระบบสะสมแต้มเดิมยังใช้ได้ */
export async function getMembership(memberId: string): Promise<Membership | null> {
  try {
    const now = new Date().toISOString();
    const [tiers, pass, cards] = await Promise.all([
      getMemberTiers([memberId]),
      // บัตรที่ต่ออายุล่วงหน้าเริ่มต่อจากใบเดิม จึงดูจากวันหมดอายุที่ไกลที่สุด
      getSupabaseAdmin()
        .from("annual_passes")
        .select("ends_at")
        .eq("member_id", memberId)
        .gt("ends_at", now)
        .order("ends_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ ends_at: string }>(),
      getSupabaseAdmin()
        .from("member_loyalty_cards")
        .select("name, discount_percent, ends_at")
        .eq("member_id", memberId)
        .lte("starts_at", now)
        .gt("ends_at", now),
    ]);
    if (pass.error) throw pass.error;
    const row = tiers.get(memberId);
    if (!row) throw new Error("member tier not found");
    return {
      tier: row.tier,
      startTier: row.start_tier,
      yearSpend: Number(row.year_spend),
      passEndsAt: pass.data?.ends_at ?? null,
      cards: (cards.data ?? []).map((c) => ({
        name: c.name as string,
        discountPercent: Number(c.discount_percent),
        endsAt: c.ends_at as string,
      })),
    };
  } catch (err) {
    console.error("getMembership failed", err);
    return null;
  }
}
