export interface Reward {
  id: string;
  name: string;
  discount_type: "percent" | "baht";
  discount_value: number;
  tiers: number[];
  usage_limit: number | null;
  points_cost: number;
  expires_on: string | null;
  active: boolean;
}

/** Reward ที่สมาชิกคนหนึ่งใช้ได้ตอนนี้; remaining = null คือไม่จำกัด */
export type MemberReward = Pick<
  Reward,
  "id" | "name" | "discount_type" | "discount_value" | "points_cost" | "expires_on"
> & { remaining: number | null };

export interface LoyaltyCardType {
  id: string;
  name: string;
  price_baht: number;
  discount_percent: number;
  days: number;
  active: boolean;
}

export function formatRewardDiscount(r: Pick<Reward, "discount_type" | "discount_value">): string {
  return r.discount_type === "percent"
    ? `ลด ${Number(r.discount_value)}%`
    : `ลด ${Number(r.discount_value)} บาท`;
}
