export interface ItemReward {
  id: string;
  name: string;
  points_cost: number;
  active: boolean;
}

export interface MemberItems {
  /** ของแลกที่เปิดอยู่ */
  catalog: ItemReward[];
  stack: { item_id: string; name: string; quantity: number }[];
  /** จำนวนชิ้นที่ใช้ไปแล้วทั้งหมด */
  usedCount: number;
  logs: {
    id: string;
    action: "redeem" | "use";
    name: string;
    quantity: number;
    bill_amount: number | null;
    created_at: string;
  }[];
}
