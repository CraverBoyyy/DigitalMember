import { formatNumber, formatThaiDate } from "@/lib/format";
import type { MemberItems } from "@/types/items";
import { formatRewardDiscount, type MemberReward } from "@/types/rewards";

interface RewardsPanelProps {
  rewards: MemberReward[];
  items: MemberItems | null;
}

const panel = "space-y-2 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm";

export function RewardsPanel({ rewards, items }: RewardsPanelProps) {
  return (
    <>
      {rewards.length > 0 && (
        <section className={panel}>
          <h2 className="text-base font-bold">สิทธิประโยชน์ของคุณ</h2>
          {rewards.map((r) => (
            <div key={r.id} className="rounded-2xl bg-[#faf7f2] p-3">
              <p className="text-sm font-bold">
                {r.name} • {formatRewardDiscount(r)}
              </p>
              <p className="text-xs text-stone-500">
                {r.points_cost > 0 ? `ใช้ ${formatNumber(r.points_cost)} แต้ม` : "ไม่ใช้แต้ม"}
                {r.remaining !== null ? ` • เหลือ ${r.remaining} ครั้ง` : ""}
                {r.expires_on ? ` • ถึง ${formatThaiDate(r.expires_on)}` : ""}
              </p>
            </div>
          ))}
          <p className="text-xs text-stone-500">แจ้งพนักงานเมื่อต้องการใช้สิทธิ์</p>
        </section>
      )}

      {items && (
        <section className={panel}>
          <h2 className="text-base font-bold">ของสะสมของคุณ</h2>
          {items.stack.length === 0 && <p className="text-xs text-stone-500">ยังไม่มีของสะสม</p>}
          {items.stack.map((i) => (
            <p key={i.item_id} className="flex justify-between rounded-2xl bg-[#faf7f2] p-3 text-sm font-bold">
              <span>{i.name}</span>
              <span>×{i.quantity}</span>
            </p>
          ))}
          {items.catalog.length > 0 && <p className="pt-2 text-sm font-bold">แลกได้ที่หน้าร้าน</p>}
          {items.catalog.map((i) => (
            <p key={i.id} className="text-xs text-stone-600">{i.name} • {formatNumber(i.points_cost)} แต้ม</p>
          ))}
        </section>
      )}
    </>
  );
}
