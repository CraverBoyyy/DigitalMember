"use client";

import { useCallback, useEffect, useState } from "react";
import { getItemRewards, saveItemReward } from "@/app/actions/items";
import { ToastBanner } from "@/components/ToastBanner";
import type { ItemReward } from "@/types/items";

const input = "min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base";

export function AdminItems() {
  const [items, setItems] = useState<ItemReward[]>([]);
  const [id, setId] = useState<string | undefined>();
  const [name, setName] = useState("");
  const [cost, setCost] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await getItemRewards();
    if (res.data) setItems(res.data);
    else setError(res.error ?? "โหลดไม่สำเร็จ");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  function reset() {
    setId(undefined);
    setName("");
    setCost("");
  }

  async function save(item: Parameters<typeof saveItemReward>[0]) {
    if (busy) return false;
    setBusy(true);
    const res = await saveItemReward(item);
    setBusy(false);
    setError(res.success ? null : (res.error ?? "บันทึกไม่สำเร็จ"));
    if (res.success) await load();
    return res.success;
  }

  return (
    <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold">Souvenir</h2>
      {error && <ToastBanner type="error" message={error} onClose={() => setError(null)} />}
      <ul className="divide-y divide-stone-100">
        {items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-2 py-2">
            <p className={`text-sm ${i.active ? "" : "opacity-50"}`}>
              <b>{i.name}</b> • {i.points_cost} แต้ม/ชิ้น
            </p>
            <div className="flex gap-1">
              <button type="button" className="min-h-[44px] rounded-xl border px-3 text-xs" onClick={() => { setId(i.id); setName(i.name); setCost(String(i.points_cost)); }}>
                แก้ไข
              </button>
              <button type="button" disabled={busy} className="min-h-[44px] rounded-xl border px-3 text-xs" onClick={() => void save({ ...i, active: !i.active })}>
                {i.active ? "ปิด" : "เปิด"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="space-y-2 rounded-2xl bg-[#faf7f2] p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const active = items.find((i) => i.id === id)?.active ?? true;
          if (await save({ id, name, points_cost: Number(cost), active })) reset();
        }}
      >
        <input required aria-label="ชื่อ Souvenir" placeholder="ชื่อของ เช่น คุกกี้ 1 ชิ้น" className={input} value={name} onChange={(e) => setName(e.target.value)} />
        <input required aria-label="แต้มต่อชิ้น" placeholder="แต้มต่อชิ้น" type="number" min={0} step={1} className={input} value={cost} onChange={(e) => setCost(e.target.value)} />
        <button type="submit" disabled={busy} className="min-h-[44px] rounded-xl bg-[#2c1e16] px-4 text-sm font-bold text-amber-50">
          {id ? "บันทึกการแก้ไข" : "เพิ่ม Souvenir"}
        </button>
        {id && <button type="button" className="ml-2 text-xs underline" onClick={reset}>ยกเลิก</button>}
      </form>
    </section>
  );
}
