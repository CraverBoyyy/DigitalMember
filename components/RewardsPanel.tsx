import { formatNumber, formatThaiDate } from "@/lib/format";
import type { Membership } from "@/lib/membership";
import { formatRewardDiscount, type LoyaltyCardType, type MemberReward } from "@/types/rewards";

interface RewardsPanelProps {
  cards: Membership["cards"];
  rewards: MemberReward[];
  cardTypes: LoyaltyCardType[];
}

const panel = "space-y-2 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm";

export function RewardsPanel({ cards, rewards, cardTypes }: RewardsPanelProps) {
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

      {(cards.length > 0 || cardTypes.length > 0) && (
        <section className={panel}>
          <h2 className="text-base font-bold">Loyalty Card</h2>
          {cards.map((c) => (
            <div key={`${c.name}-${c.endsAt}`} className="rounded-2xl bg-[#2c1e16] p-3 text-amber-50">
              <p className="text-sm font-bold">{c.name} • ใช้งานอยู่</p>
              <p className="text-xs text-amber-200">
                ลด {c.discountPercent}% ถึง {formatThaiDate(c.endsAt)}
              </p>
            </div>
          ))}
          {cardTypes.map((c) => (
            <div key={c.id} className="rounded-2xl bg-[#faf7f2] p-3">
              <p className="text-sm font-bold">{c.name}</p>
              <p className="text-xs text-stone-500">
                ลด {c.discount_percent}% • {c.days} วัน • {formatNumber(Number(c.price_baht))} บาท
              </p>
            </div>
          ))}
          {cardTypes.length > 0 && (
            <p className="text-xs text-stone-500">
              สมัครและชำระเงินได้ที่หน้าร้าน ร้านจะเพิ่มบัตรให้ในบัตรสมาชิกของคุณ
            </p>
          )}
        </section>
      )}
    </>
  );
}
