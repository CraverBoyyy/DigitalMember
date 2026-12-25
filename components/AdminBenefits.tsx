"use client";

import { useEffect, useState } from "react";
import { getTierBenefits, saveTierBenefits } from "@/app/actions/club";
import { TierBadge } from "@/components/TierBadge";
import { ToastBanner } from "@/components/ToastBanner";
import { TIERS } from "@/lib/membership";

export function AdminBenefits() {
  const [text, setText] = useState<Record<number, string> | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    void getTierBenefits().then(setText);
  }, []);

  async function save(tier: number) {
    const res = await saveTierBenefits(tier, text?.[tier] ?? "");
    setToast(res.success ? { type: "success", message: "บันทึกแล้ว" } : { type: "error", message: res.error ?? "ไม่สำเร็จ" });
  }

  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold">สิทธิประโยชน์ของสมาชิกแต่ละขั้น</h2>
      {toast && <ToastBanner type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      {text &&
        TIERS.map((t, i) => (
          <div key={t.id} className="space-y-2">
            <TierBadge tier={t} />
            <textarea
              aria-label={`สิทธิประโยชน์ ${t.name}`}
              rows={3}
              maxLength={1000}
              placeholder="หนึ่งข้อต่อหนึ่งบรรทัด"
              className="w-full rounded-xl border border-stone-300 p-3 text-base"
              value={text[i] ?? ""}
              onChange={(e) => setText({ ...text, [i]: e.target.value })}
            />
            <button type="button" className="min-h-[44px] rounded-xl bg-[#2c1e16] px-4 text-sm font-bold text-amber-50" onClick={() => void save(i)}>
              บันทึก {t.name}
            </button>
          </div>
        ))}
    </section>
  );
}
