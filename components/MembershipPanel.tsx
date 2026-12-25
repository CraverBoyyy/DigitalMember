import { TierBadge } from "@/components/TierBadge";
import { formatNumber, formatThaiDate } from "@/lib/format";
import {
  ANNUAL_PASS,
  TIERS,
  getDiscountPercent,
  getNextTier,
  getTier,
  type Membership,
} from "@/lib/membership";

export function MembershipPanel({ membership }: { membership: Membership }) {
  const { yearSpend, passEndsAt, startTier } = membership;
  const tier = getTier(membership.tier);
  const next = getNextTier(membership);
  const keep = TIERS[startTier].minSpend ?? 0;
  const mustKeep = membership.tier === startTier && startTier > 0 && yearSpend < keep;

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
                width: `${Math.min(100, (yearSpend / next.minSpend) * 100)}%`,
                backgroundColor: next.color,
              }}
            />
          </div>
        )}
        <p className="text-xs text-stone-500">
          ยอดซื้อปีนี้ {formatNumber(yearSpend)} บาท
          {next
            ? ` • อีก ${formatNumber(next.minSpend - yearSpend)} บาทเป็น ${next.name}`
            : ""}
          {" • ยอดเริ่มนับใหม่ทุกวันที่ 1 ม.ค."}
        </p>
        {mustKeep && tier.minSpend !== null && (
          <p className="mt-1 text-xs font-semibold text-amber-800">
            ซื้ออีก {formatNumber(keep - yearSpend)} บาทภายใน 31 ธ.ค. เพื่อรักษาระดับ {tier.name}
          </p>
        )}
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
