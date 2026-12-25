"use server";

import { z } from "zod";
import { getMemberItems } from "@/lib/items-server";
import { isAdminAuthenticated, isStaffAuthenticated } from "@/lib/staff-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ActionResponse } from "@/types/database";
import type { ItemReward, MemberItems } from "@/types/items";

const moveSchema = z.object({
  memberId: z.string().uuid(),
  itemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(100),
});

const itemSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "กรุณาตั้งชื่อ Souvenir").max(80),
  points_cost: z.number().int().min(0).max(100000),
  active: z.boolean(),
});

async function moveItem(
  fn: "redeem_item" | "use_item",
  input: z.input<typeof moveSchema>
): Promise<ActionResponse<{ items: MemberItems; totalPoints: number }>> {
  if (!(await isStaffAuthenticated())) return { success: false, error: "เซสชันพนักงานหมดอายุ" };
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "จำนวนไม่ถูกต้อง" };
  const { memberId, itemId, quantity } = parsed.data;
  const db = getSupabaseAdmin();
  const { error } = await db.rpc(fn, { p_member_id: memberId, p_item_id: itemId, p_qty: quantity });
  if (error) {
    const message = error.message.includes("not_enough_points")
      ? "แต้มไม่พอ"
      : error.message.includes("not_enough_items")
        ? "Souvenir ที่สะสมไม่พอ"
        : "ทำรายการไม่สำเร็จ กรุณาตรวจว่ารัน migration 004 แล้ว";
    return { success: false, error: message };
  }
  const [items, member] = await Promise.all([
    getMemberItems(memberId),
    db.from("members").select("total_points").eq("id", memberId).single<{ total_points: number }>(),
  ]);
  if (!items || !member.data) return { success: false, error: "บันทึกแล้ว แต่โหลดข้อมูลไม่สำเร็จ กรุณาค้นหาใหม่" };
  return { success: true, data: { items, totalPoints: member.data.total_points } };
}

export async function redeemItem(input: z.input<typeof moveSchema>) {
  return moveItem("redeem_item", input);
}

export async function useItem(input: z.input<typeof moveSchema>) {
  return moveItem("use_item", input);
}

export async function getItemRewards(): Promise<ActionResponse<ItemReward[]>> {
  if (!(await isAdminAuthenticated())) return { success: false, error: "กรุณายืนยัน PIN เจ้าของร้าน" };
  const { data, error } = await getSupabaseAdmin().from("item_rewards").select("*").order("created_at");
  if (error) return { success: false, error: "โหลด Souvenirไม่ได้ กรุณารัน migration 004" };
  return { success: true, data: data as ItemReward[] };
}

export async function saveItemReward(input: z.input<typeof itemSchema>): Promise<ActionResponse<null>> {
  if (!(await isAdminAuthenticated())) return { success: false, error: "กรุณายืนยัน PIN เจ้าของร้าน" };
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  const { error } = await getSupabaseAdmin().from("item_rewards").upsert(parsed.data);
  return error ? { success: false, error: "บันทึกไม่สำเร็จ" } : { success: true, data: null };
}
