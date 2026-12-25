/**
 * กติการะดับสมาชิกและบัตรรายปี — แก้ตัวเลขทั้งหมดได้ที่ไฟล์นี้
 * ตัวเลขปัจจุบันเป็นค่าตัวอย่าง
 */
export const TIERS = [
  { id: "green", name: "Green", minPoints: 0, discountPercent: 0, color: "#15803d" },
  { id: "red", name: "Red", minPoints: 20, discountPercent: 3, color: "#b91c1c" },
  { id: "silver", name: "Silver", minPoints: 50, discountPercent: 5, color: "#64748b" },
  { id: "gold", name: "Gold", minPoints: 100, discountPercent: 7, color: "#a16207" },
  { id: "black", name: "Black", minPoints: 200, discountPercent: 10, color: "#171717" },
] as const;

export const ANNUAL_PASS = {
  priceBaht: 399,
  discountPercent: 15,
  days: 365,
} as const;

export type Tier = (typeof TIERS)[number];

export interface Membership {
  yearPoints: number;
  /** null = ไม่มีบัตรรายปีที่ยังใช้ได้ */
  passEndsAt: string | null;
}

export function getTier(yearPoints: number): Tier {
  return [...TIERS].reverse().find((t) => yearPoints >= t.minPoints) ?? TIERS[0];
}

export function getNextTier(yearPoints: number): Tier | null {
  return TIERS.find((t) => t.minPoints > yearPoints) ?? null;
}

/** ส่วนลดของระดับกับบัตรรายปีไม่บวกกัน ใช้อันที่มากกว่า */
export function getDiscountPercent({ yearPoints, passEndsAt }: Membership): number {
  return Math.max(
    getTier(yearPoints).discountPercent,
    passEndsAt ? ANNUAL_PASS.discountPercent : 0
  );
}

export function applyDiscount(billBaht: number, percent: number): number {
  return Math.round(billBaht * (100 - percent)) / 100;
}
