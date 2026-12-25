import { TierBadge } from "@/components/TierBadge";
import { formatNumber, formatThaiDate } from "@/lib/format";
import {
  ANNUAL_PASS,
  getDiscountPercent,
  getNextTier,
  getTier,
  type Membership,
} from "@/lib/membership";

export function MembershipPanel({ membership }: { membership: Membership }) {
  const { yearPoints, passEndsAt } = membership;
  const tier = getTier(yearPoints);
  const next = getNextTier(yearPoints);

  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">ระดับสมาชิก</h2>
        <TierBadge tier={tier} />
      </div>

      <p className="text-sm text-stone-600">
        ส่วนลดของคุณตอนนี้{" "}
        <span className="text-lg font-extrabold text-emerald-700">
          {getDiscountPercent(membership)}%
        </span>
      </p>

      <div>
        {next && (
          <div className="mb-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, (yearPoints / next.minPoints) * 100)}%`,
                backgroundColor: next.color,
              }}
            />
          </div>
        )}
        <p className="text-xs text-stone-500">
          แต้มปีนี้ {formatNumber(yearPoints)}
          {next
            ? ` • อีก ${formatNumber(next.minPoints - yearPoints)} แต้มเป็น ${next.name} (ส่วนลด ${next.discountPercent}%)`
            : " • คุณอยู่ระดับสูงสุดแล้ว"}
          {" • ระดับเริ่มนับใหม่ทุกวันที่ 1 ม.ค."}
        </p>
      </div>

      <div className="rounded-2xl bg-[#faf7f2] p-4">
        <p className="text-sm font-bold">บัตรรายปี • ส่วนลด {ANNUAL_PASS.discountPercent}%</p>
        <p className="mt-0.5 text-xs text-stone-500">
          {passEndsAt
            ? `ใช้ได้ถึง ${formatThaiDate(passEndsAt)}`
            : `อายุ ${ANNUAL_PASS.days} วันนับจากวันสมัคร (ไม่รวมกับส่วนลดระดับสมาชิก)`}
        </p>
        <p className="mt-3 text-sm font-semibold text-[#2c1e16]">
          {passEndsAt ? "ต่ออายุ" : "สมัคร"}ได้ที่เคาน์เตอร์ร้าน ราคา{" "}
          {formatNumber(ANNUAL_PASS.priceBaht)} บาท
        </p>
      </div>
    </section>
  );
}
