import { formatNumber, formatThaiDate } from "@/lib/format";
import { ANNUAL_PASS, type Membership } from "@/lib/membership";

/** Loyalty Card = บัตรรายปี */
export function LoyaltyPanel({ membership: { passEndsAt, cards } }: { membership: Membership }) {
  return (
    <section className="space-y-2 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold">Loyalty Card รายปี • ส่วนลด {ANNUAL_PASS.discountPercent}%</h2>
      <p className="text-sm font-semibold">
        {passEndsAt ? `ใช้งานอยู่ ถึง ${formatThaiDate(passEndsAt)}` : "ยังไม่ได้สมัคร"}
      </p>
      {cards.map((c) => (
        <p key={`${c.name}-${c.endsAt}`} className="text-sm">
          {c.name}: ลด {c.discountPercent}% ถึง {formatThaiDate(c.endsAt)}
        </p>
      ))}
      <p className="text-xs text-stone-500">
        {passEndsAt ? "ต่ออายุ" : "สมัคร"}ได้ที่ร้าน ราคา {formatNumber(ANNUAL_PASS.priceBaht)} บาท อายุ {ANNUAL_PASS.days} วัน (ไม่รวมกับส่วนลดระดับสมาชิก)
      </p>
    </section>
  );
}
