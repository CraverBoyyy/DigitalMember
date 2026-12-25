"use client";

import { useState } from "react";
import { redeemItem, useItem as consumeItem } from "@/app/actions/items";
import { formatNumber, formatThaiDateTime } from "@/lib/format";
import type { MemberItems } from "@/types/items";

interface Props {
  memberId: string;
  totalPoints: number;
  items: MemberItems;
  useItemId: string;
  useQty: string;
  onSelect: (id: string) => void;
  onQty: (qty: string) => void;
  onChange: (items: MemberItems, totalPoints: number) => void;
  onError: (message: string) => void;
}

const field = "min-h-[44px] rounded-xl border border-stone-300 bg-white px-2 text-base";
const button = "min-h-[44px] rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold disabled:opacity-50";

export function StaffItems(p: Props) {
  const [redeemId, setRedeemId] = useState("");
  const [redeemQty, setRedeemQty] = useState("1");
  const [busy, setBusy] = useState(false);

  async function move(action: typeof redeemItem, itemId: string, qty: string, label: string) {
    if (busy || !window.confirm(`ยืนยัน${label} ${qty} ชิ้น?`)) return;
    setBusy(true);
    const res = await action({ memberId: p.memberId, itemId, quantity: Number(qty) });
    setBusy(false);
    if (!res.data) return p.onError(res.error ?? "ทำรายการไม่สำเร็จ");
    p.onChange(res.data.items, res.data.totalPoints);
    setRedeemId("");
    p.onSelect("");
  }

  return (
    <div className="mb-5 space-y-3 rounded-2xl border border-stone-200 p-3">
      <p className="text-sm font-bold">Souvenir • ใช้ไปแล้ว {formatNumber(p.items.usedCount)} ชิ้น</p>

      <div className="flex gap-2">
        <select aria-label="แลกของ" className={`${field} min-w-0 flex-1`} value={redeemId} onChange={(e) => setRedeemId(e.target.value)}>
          <option value="">แลกแต้มเก็บเป็นของ…</option>
          {p.items.catalog.map((i) => (
            <option key={i.id} value={i.id}>{i.name} ({i.points_cost} แต้ม)</option>
          ))}
        </select>
        <input aria-label="จำนวนที่แลก" type="number" min={1} className={`${field} w-16`} value={redeemQty} onChange={(e) => setRedeemQty(e.target.value)} />
        <button type="button" disabled={busy || !redeemId} className={button} onClick={() => void move(redeemItem, redeemId, redeemQty, "แลกเก็บ")}>
          แลก
        </button>
      </div>

      {p.items.stack.length === 0 ? (
        <p className="text-xs text-stone-500">ยังไม่มีSouvenir ที่สะสม</p>
      ) : (
        <>
          <div className="flex gap-2">
            <select aria-label="ใช้Souvenir ที่สะสม" className={`${field} min-w-0 flex-1`} value={p.useItemId} onChange={(e) => p.onSelect(e.target.value)}>
              <option value="">ไม่ใช้Souvenir ที่สะสม</option>
              {p.items.stack.map((s) => (
                <option key={s.item_id} value={s.item_id}>{s.name} (มี {s.quantity})</option>
              ))}
            </select>
            <input aria-label="จำนวนที่ใช้" type="number" min={1} className={`${field} w-16`} value={p.useQty} onChange={(e) => p.onQty(e.target.value)} />
            <button type="button" disabled={busy || !p.useItemId} className={button} onClick={() => void move(consumeItem, p.useItemId, p.useQty, "ใช้ (ไม่มียอดซื้อ)")}>
              ใช้เลย
            </button>
          </div>
          {p.useItemId && (
            <p className="text-xs text-amber-800">ถ้ามียอดซื้อ ให้กรอกยอดบิลแล้วกด “ยืนยันเพิ่มแต้ม” ระบบจะตัดของพร้อมบันทึกยอด</p>
          )}
        </>
      )}

      {p.items.logs.length > 0 && (
        <details className="text-xs text-stone-600">
          <summary className="cursor-pointer py-2">ประวัติล่าสุด</summary>
          {p.items.logs.map((l) => (
            <p key={l.id}>
              {formatThaiDateTime(l.created_at)} • {l.action === "redeem" ? "แลก" : "ใช้"} {l.name} ×{l.quantity}
              {l.bill_amount !== null ? ` • ยอดจ่าย ${formatNumber(Number(l.bill_amount))} บาท` : ""}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
