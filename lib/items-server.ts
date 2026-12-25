import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ItemReward, MemberItems } from "@/types/items";

/** คืน null หากยังไม่ได้รัน migration 004 */
export async function getMemberItems(memberId: string): Promise<MemberItems | null> {
  const db = getSupabaseAdmin();
  const [catalog, stack, used, logs] = await Promise.all([
    db.from("item_rewards").select("id, name, points_cost, active").eq("active", true).order("created_at"),
    db.from("member_items").select("item_id, quantity, item_rewards(name)").eq("member_id", memberId).gt("quantity", 0),
    db.from("item_logs").select("quantity").eq("member_id", memberId).eq("action", "use"),
    db.from("item_logs").select("id, action, quantity, bill_amount, created_at, item_rewards(name)")
      .eq("member_id", memberId).order("created_at", { ascending: false }).limit(10),
  ]);
  const error = catalog.error ?? stack.error ?? used.error ?? logs.error;
  if (error) {
    console.error("getMemberItems failed", error);
    return null;
  }
  const nameOf = (row: unknown) => (row as { item_rewards: { name: string } }).item_rewards.name;
  return {
    catalog: catalog.data as ItemReward[],
    stack: (stack.data ?? []).map((r) => ({ item_id: r.item_id as string, quantity: r.quantity as number, name: nameOf(r) })),
    usedCount: (used.data ?? []).reduce((sum, r) => sum + Number(r.quantity), 0),
    logs: (logs.data ?? []).map((r) => ({
      id: r.id as string,
      action: r.action as "redeem" | "use",
      quantity: r.quantity as number,
      bill_amount: r.bill_amount as number | null,
      created_at: r.created_at as string,
      name: nameOf(r),
    })),
  };
}
