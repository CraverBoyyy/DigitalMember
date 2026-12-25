/**
 * กติการะดับสมาชิกและบัตรรายปี — แก้ตัวเลขทั้งหมดได้ที่ไฟล์นี้
 * minSpend = ยอดจ่ายจริง (บาท) ต่อปีปฏิทิน; null = เชิญเท่านั้น (ต้องอยู่ท้ายสุด)
 */
export const TIERS = [
  { id: "green", name: "Green", minSpend: 0, discountPercent: 0, color: "#15803d" },
  { id: "red", name: "Red", minSpend: 10000, discountPercent: 3, color: "#b91c1c" },
  { id: "silver", name: "Silver", minSpend: 20000, discountPercent: 5, color: "#64748b" },
  { id: "gold", name: "Gold", minSpend: 30000, discountPercent: 7, color: "#a16207" },
  { id: "black", name: "Black", minSpend: null, discountPercent: 10, color: "#171717" },
] as const;

export const SPEND_THRESHOLDS = TIERS.flatMap((t) => (t.minSpend === null ? [] : [t.minSpend]));

export const ANNUAL_PASS = {
  priceBaht: 399,
  discountPercent: 15,
  days: 365,
} as const;

export type Tier = (typeof TIERS)[number];

export interface Membership {
  /** ลำดับใน TIERS */
  tier: number;
  /** ระดับ ณ ต้นปี (ยังไม่รวมการเลื่อนในปีนี้) */
  startTier: number;
  yearSpend: number;
  /** null = ไม่มีบัตรรายปีที่ยังใช้ได้ */
  passEndsAt: string | null;
  /** Loyalty Card ที่ใช้งานอยู่ */
  cards: { name: string; discountPercent: number; endsAt: string }[];
}

export function getTier(index: number): Tier {
  return TIERS[index] ?? TIERS[0];
}

/** ระดับที่เลื่อนได้ในปีนี้; null = เลื่อนครบแล้ว หรือขั้นถัดไปต้องได้รับเชิญ */
export function getNextTier({ tier, startTier }: Membership) {
  if (tier !== startTier) return null;
  const next = TIERS[tier + 1];
  return next && next.minSpend !== null ? next : null;
}

/** ส่วนลดของระดับ บัตรรายปี และ Loyalty Card ไม่บวกกัน ใช้อันที่มากกว่า */
export function getDiscountPercent({ tier, passEndsAt, cards }: Membership): number {
  return Math.max(
    getTier(tier).discountPercent,
    passEndsAt ? ANNUAL_PASS.discountPercent : 0,
    ...cards.map((c) => c.discountPercent)
  );
}

export function applyDiscount(billBaht: number, percent: number): number {
  return Math.round(billBaht * (100 - percent)) / 100;
}
