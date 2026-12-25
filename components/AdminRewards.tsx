"use client";

import { useCallback, useEffect, useState } from "react";
import {
  findMemberForGrant,
  getRewardSettings,
  grantLoyaltyCard,
  saveCardType,
  saveReward,
} from "@/app/actions/rewards";
import { TierBadge } from "@/components/TierBadge";
import { ToastBanner } from "@/components/ToastBanner";
import { formatNumber, formatThaiDate } from "@/lib/format";
import { TIERS } from "@/lib/membership";
import { formatRewardDiscount, type LoyaltyCardType, type Reward } from "@/types/rewards";

const EMPTY_REWARD = {
  id: undefined as string | undefined,
  name: "",
  discount_type: "percent" as Reward["discount_type"],
  discount_value: "",
  tiers: [] as number[],
  usage_limit: "1",
  points_cost: "0",
  expires_on: "",
};

const EMPTY_CARD = {
  id: undefined as string | undefined,
  name: "",
  price_baht: "",
  discount_percent: "",
  days: "365",
};

const input =
  "min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base";
const button =
  "min-h-[44px] rounded-xl bg-[#2c1e16] px-4 text-sm font-bold text-amber-50 disabled:opacity-50";
const smallButton =
  "min-h-[44px] rounded-xl border border-stone-200 px-3 text-xs font-semibold";
const panel = "space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm";

export function AdminRewards() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [cardTypes, setCardTypes] = useState<LoyaltyCardType[]>([]);
  const [reward, setReward] = useState(EMPTY_REWARD);
  const [card, setCard] = useState(EMPTY_CARD);
  const [query, setQuery] = useState("");
  const [member, setMember] = useState<{ id: string; display_name: string; member_code: string } | null>(null);
  const [typeId, setTypeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const load = useCallback(async () => {
    const res = await getRewardSettings();
    if (!res.success || !res.data) {
      setToast({ type: "error", message: res.error ?? "โหลดข้อมูลไม่สำเร็จ" });
      return;
    }
    setRewards(res.data.rewards);
    setCardTypes(res.data.cardTypes);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** เรียก action แล้วโหลดรายการใหม่; คืน true เมื่อสำเร็จ */
  async function run(action: () => Promise<{ success: boolean; error?: string }>, done: string) {
    if (busy) return false;
    setBusy(true);
    const res = await action();
    setBusy(false);
    setToast(
      res.success
        ? { type: "success", message: done }
        : { type: "error", message: res.error ?? "ทำรายการไม่สำเร็จ" }
    );
    if (res.success) await load();
    return res.success;
  }

  async function submitReward(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      () =>
        saveReward({
          ...reward,
          discount_value: Number(reward.discount_value),
          usage_limit: reward.usage_limit ? Number(reward.usage_limit) : null,
          points_cost: Number(reward.points_cost || 0),
          expires_on: reward.expires_on || null,
          active: rewards.find((r) => r.id === reward.id)?.active ?? true,
        }),
      "บันทึก Reward แล้ว"
    );
    if (ok) setReward(EMPTY_REWARD);
  }

  async function submitCard(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      () =>
        saveCardType({
          id: card.id,
          name: card.name,
          price_baht: Number(card.price_baht),
          discount_percent: Number(card.discount_percent),
          days: Number(card.days),
          active: cardTypes.find((c) => c.id === card.id)?.active ?? true,
        }),
      "บันทึกบัตรแล้ว"
    );
    if (ok) setCard(EMPTY_CARD);
  }

  async function searchMember(e: React.FormEvent) {
    e.preventDefault();
    setMember(null);
    const res = await findMemberForGrant(query);
    if (!res.success || !res.data) {
      setToast({ type: "error", message: res.error ?? "ไม่พบสมาชิก" });
      return;
    }
    setMember(res.data);
  }

  async function grant() {
    const type = cardTypes.find((c) => c.id === typeId);
    if (!member || !type) return;
    if (!window.confirm(`รับเงิน ${type.price_baht} บาท และเปิด ${type.name} ให้ ${member.display_name}?`)) return;

    let endsAt = "";
    const ref = `admin-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const ok = await run(async () => {
      const res = await grantLoyaltyCard({ memberId: member.id, typeId: type.id, ref });
      endsAt = res.data?.endsAt ?? "";
      return res;
    }, "เปิดบัตรแล้ว");
    if (ok) {
      setToast({ type: "success", message: `เปิด ${type.name} แล้ว ใช้ได้ถึง ${formatThaiDate(endsAt)}` });
      setMember(null);
      setQuery("");
    }
  }

  return (
    <>
      {toast && <ToastBanner type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <section className={panel}>
        <h2 className="text-base font-bold">Reward</h2>
        <ul className="divide-y divide-stone-100">
          {rewards.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2">
              <div className={r.active ? "" : "opacity-50"}>
                <p className="text-sm font-bold">
                  {r.name} • {formatRewardDiscount(r)}
                </p>
                <p className="text-xs text-stone-500">
                  {r.usage_limit ? `คนละ ${r.usage_limit} ครั้ง` : "ไม่จำกัดครั้ง"} • ใช้ {formatNumber(r.points_cost)} แต้ม
                  {r.expires_on ? ` • ถึง ${formatThaiDate(r.expires_on)}` : ""}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {r.tiers.map((t) => TIERS[t] && <TierBadge key={t} tier={TIERS[t]} />)}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className={smallButton}
                  onClick={() =>
                    setReward({
                      id: r.id,
                      name: r.name,
                      discount_type: r.discount_type,
                      discount_value: String(r.discount_value),
                      tiers: r.tiers,
                      usage_limit: r.usage_limit ? String(r.usage_limit) : "",
                      points_cost: String(r.points_cost),
                      expires_on: r.expires_on ?? "",
                    })
                  }
                >
                  แก้ไข
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={busy}
                  onClick={() => void run(() => saveReward({ ...r, discount_value: Number(r.discount_value), active: !r.active }), "อัปเดตแล้ว")}
                >
                  {r.active ? "ปิด" : "เปิด"}
                </button>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={submitReward} className="space-y-3 rounded-2xl bg-[#faf7f2] p-3">
          <p className="text-sm font-bold">{reward.id ? "แก้ไข Reward" : "เพิ่ม Reward"}</p>
          <label className="block text-xs font-semibold">
            ชื่อ
            <input required className={input} value={reward.name} onChange={(e) => setReward({ ...reward, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold">
              ชนิดส่วนลด
              <select className={input} value={reward.discount_type} onChange={(e) => setReward({ ...reward, discount_type: e.target.value as Reward["discount_type"] })}>
                <option value="percent">เปอร์เซ็นต์ (%)</option>
                <option value="baht">บาท</option>
              </select>
            </label>
            <label className="block text-xs font-semibold">
              ส่วนลด
              <input required type="number" min={0.01} step="0.01" className={input} value={reward.discount_value} onChange={(e) => setReward({ ...reward, discount_value: e.target.value })} />
            </label>
            <label className="block text-xs font-semibold">
              ครั้งต่อคน (ว่าง = ไม่จำกัด)
              <input type="number" min={1} step={1} className={input} value={reward.usage_limit} onChange={(e) => setReward({ ...reward, usage_limit: e.target.value })} />
            </label>
            <label className="block text-xs font-semibold">
              แต้มที่ใช้แลก
              <input type="number" min={0} step={1} className={input} value={reward.points_cost} onChange={(e) => setReward({ ...reward, points_cost: e.target.value })} />
            </label>
          </div>
          <label className="block text-xs font-semibold">
            วันหมดอายุ (ไม่บังคับ)
            <input type="date" className={input} value={reward.expires_on} onChange={(e) => setReward({ ...reward, expires_on: e.target.value })} />
          </label>
          <fieldset>
            <legend className="text-xs font-semibold">ระดับบัตรที่ใช้ได้</legend>
            <div className="flex flex-wrap gap-3">
              {TIERS.map((t, i) => (
                <label key={t.id} className="flex min-h-[44px] items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={reward.tiers.includes(i)}
                    onChange={(e) =>
                      setReward({
                        ...reward,
                        tiers: e.target.checked ? [...reward.tiers, i] : reward.tiers.filter((x) => x !== i),
                      })
                    }
                  />
                  <TierBadge tier={t} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={button}>บันทึก Reward</button>
            {reward.id && (
              <button type="button" className={smallButton} onClick={() => setReward(EMPTY_REWARD)}>ยกเลิก</button>
            )}
          </div>
        </form>
      </section>

      <section className={panel}>
        <h2 className="text-base font-bold">Loyalty Card</h2>
        <ul className="divide-y divide-stone-100">
          {cardTypes.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 py-2">
              <p className={`text-sm ${c.active ? "" : "opacity-50"}`}>
                <span className="font-bold">{c.name}</span> • {formatNumber(Number(c.price_baht))} บาท • ลด {c.discount_percent}% • {c.days} วัน
              </p>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => setCard({ id: c.id, name: c.name, price_baht: String(c.price_baht), discount_percent: String(c.discount_percent), days: String(c.days) })}
                >
                  แก้ไข
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={busy}
                  onClick={() => void run(() => saveCardType({ ...c, price_baht: Number(c.price_baht), active: !c.active }), "อัปเดตแล้ว")}
                >
                  {c.active ? "ปิด" : "เปิด"}
                </button>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={submitCard} className="space-y-3 rounded-2xl bg-[#faf7f2] p-3">
          <p className="text-sm font-bold">{card.id ? "แก้ไขบัตร" : "สร้างบัตรใหม่"}</p>
          <label className="block text-xs font-semibold">
            ชื่อบัตร
            <input required className={input} value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-semibold">
              ราคา (บาท)
              <input required type="number" min={0} className={input} value={card.price_baht} onChange={(e) => setCard({ ...card, price_baht: e.target.value })} />
            </label>
            <label className="block text-xs font-semibold">
              ส่วนลด (%)
              <input required type="number" min={0} max={100} step={1} className={input} value={card.discount_percent} onChange={(e) => setCard({ ...card, discount_percent: e.target.value })} />
            </label>
            <label className="block text-xs font-semibold">
              อายุ (วัน)
              <input required type="number" min={1} step={1} className={input} value={card.days} onChange={(e) => setCard({ ...card, days: e.target.value })} />
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={button}>บันทึกบัตร</button>
            {card.id && (
              <button type="button" className={smallButton} onClick={() => setCard(EMPTY_CARD)}>ยกเลิก</button>
            )}
          </div>
        </form>

        <div className="space-y-3 rounded-2xl border border-amber-200 p-3">
          <p className="text-sm font-bold">เพิ่มบัตรให้ลูกค้า (หลังรับเงินแล้ว)</p>
          <form onSubmit={searchMember} className="flex gap-2">
            <input aria-label="เบอร์โทรหรือรหัสสมาชิก" placeholder="เบอร์โทรหรือรหัสสมาชิก" className={input} value={query} onChange={(e) => { setQuery(e.target.value); setMember(null); }} />
            <button type="submit" className={button}>ค้นหา</button>
          </form>
          {member && (
            <>
              <p className="text-sm font-bold">{member.display_name} ({member.member_code})</p>
              <select aria-label="เลือกบัตร" className={input} value={typeId} onChange={(e) => setTypeId(e.target.value)}>
                <option value="">เลือกบัตร</option>
                {cardTypes.filter((c) => c.active).map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatNumber(Number(c.price_baht))} บาท)</option>
                ))}
              </select>
              <button type="button" className={button} disabled={busy || !typeId} onClick={() => void grant()}>
                ยืนยันรับเงินและเปิดบัตร
              </button>
            </>
          )}
        </div>
      </section>
    </>
  );
}
