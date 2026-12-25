"use client";

import { useCallback, useEffect, useState } from "react";
import { getLoyaltyMembers, type LoyaltyMember } from "@/app/actions/club";
import { MemberManager } from "@/components/MemberManager";
import { ToastBanner } from "@/components/ToastBanner";
import { formatPhoneNumber, formatThaiDate } from "@/lib/format";

export function LoyaltyMembers() {
  const [list, setList] = useState<LoyaltyMember[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await getLoyaltyMembers();
    if (res.data) setList(res.data);
    else setError(res.error ?? "โหลดไม่สำเร็จ");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const shown = (list ?? []).filter((m) =>
    [m.display_name, m.phone_number, m.member_code].some((v) => v.toLowerCase().includes(q))
  );
  const now = Date.now();

  return (
    <>
      {error && <ToastBanner type="error" message={error} onClose={() => setError(null)} />}
      <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold">
          ลูกค้าที่สมัคร ({(list ?? []).filter((m) => Date.parse(m.endsAt) > now).length} คนที่ยังใช้งาน)
        </h2>
        <input aria-label="ค้นหา" placeholder="ชื่อ เบอร์โทร หรือรหัสสมาชิก" className="min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-base" value={query} onChange={(e) => setQuery(e.target.value)} />
        {list && shown.length === 0 && <p className="text-sm text-stone-500">ไม่พบรายชื่อ</p>}
        <ul className="divide-y divide-stone-100">
          {shown.map((m) => (
            <li key={m.id} className="py-2 text-sm">
              <b>{m.display_name}</b> • {m.member_code} • {formatPhoneNumber(m.phone_number)}
              <span className={`block text-xs ${Date.parse(m.endsAt) > now ? "text-emerald-700" : "text-red-700"}`}>
                {Date.parse(m.endsAt) > now ? "ใช้งานอยู่ ถึง" : "หมดอายุ"} {formatThaiDate(m.endsAt)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <MemberManager mode="loyalty" onGranted={() => void load()} />
    </>
  );
}
