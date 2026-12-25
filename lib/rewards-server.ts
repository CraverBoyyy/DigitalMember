import "server-only";

import { SPEND_THRESHOLDS } from "@/lib/membership";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { LoyaltyCardType, MemberReward } from "@/types/rewards";

/** คืนรายการว่างหากอ่านไม่ได้ (เช่น ยังไม่ได้รัน migration 003) */
export async function getMemberRewards(memberId: string): Promise<MemberReward[]> {
  const { data, error } = await getSupabaseAdmin().rpc("member_rewards", {
    p_member_id: memberId,
    p_thresholds: SPEND_THRESHOLDS,
  });
  if (error) {
    console.error("member_rewards failed", error);
    return [];
  }
  return data as MemberReward[];
}

export async function getActiveCardTypes(): Promise<LoyaltyCardType[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("loyalty_card_types")
    .select("*")
    .eq("active", true)
    .order("created_at");
  if (error) {
    console.error("loyalty_card_types failed", error);
    return [];
  }
  return data as LoyaltyCardType[];
}
