"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getRewardSettings,
  saveReward,
} from "@/app/actions/rewards";
import { TierBadge } from "@/components/TierBadge";
import { ToastBanner } from "@/components/ToastBanner";
import { formatNumber, formatThaiDate } from "@/lib/format";
import { TIERS } from "@/lib/membership";
import { formatRewardDiscount, type Reward } from "@/types/rewards";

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

const input =
  "min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base";
const button =
  "min-h-[44px] rounded-xl bg-[#2c1e16] px-4 text-sm font-bold text-amber-50 disabled:opacity-50";
const smallButton =
  "min-h-[44px] rounded-xl border border-stone-200 px-3 text-xs font-semibold";
const panel = "space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm";

export function AdminRewards() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [reward, setReward] = useState(EMPTY_REWARD);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const load = useCallback(async () => {
    const res = await getRewardSettings();
    if (!res.success || !res.data) {
      setToast({ type: "error", message: res.error ?? "โหลดข้อมูลไม่สำเร็จ" });
      return;
    }
    setRewards(res.data.rewards);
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

  return (
    <>
      {toast && <ToastBanner type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <section className={panel}>
        <h2 className="text-base font-bold">Reward ส่วนลด</h2>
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

    </>
  );
}
