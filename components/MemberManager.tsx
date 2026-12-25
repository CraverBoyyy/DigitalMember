"use client";

import { useState } from "react";
import { adjustPoints, grantLoyaltyMember, searchMembers, updateMember } from "@/app/actions/members-admin";
import { deleteMember, getTierOverride, setTierOverride } from "@/app/actions/club";
import { ToastBanner } from "@/components/ToastBanner";
import { formatNumber, formatThaiDate } from "@/lib/format";
import { ANNUAL_PASS, TIERS } from "@/lib/membership";
import type { Member } from "@/types/database";

const input = "min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base";
const button = "min-h-[44px] shrink-0 rounded-xl bg-[#2c1e16] px-4 text-sm font-bold text-amber-50 disabled:opacity-50";
const panel = "space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm";
const newRef = () => `admin-${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** mode "edit" = แก้ข้อมูล/แต้ม, "loyalty" = เปิด Loyalty Card */
export function MemberManager({ mode, onGranted }: { mode: "edit" | "loyalty"; onGranted?: () => void }) {
  const [tier, setTier] = useState("");
  const [expires, setExpires] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [member, setMember] = useState<Member | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [ref, setRef] = useState(newRef);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const fail = (message?: string) => setToast({ type: "error", message: message ?? "ทำรายการไม่สำเร็จ" });
  const done = (message: string) => setToast({ type: "success", message });

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  function select(m: Member) {
    setMember(m);
    setName(m.display_name);
    setPhone(m.phone_number);
    setAmount("");
    setReason("");
    setRef(newRef());
    setTier("");
    setExpires("");
    if (mode === "edit") {
      void getTierOverride(m.id).then((res) => {
        if (!res.success) return fail(res.error);
        setTier(res.data ? String(res.data.tier) : "");
        setExpires(res.data?.expires_on ?? "");
      });
    }
  }

  const saveTier = () =>
    run(async () => {
      const res = await setTierOverride({
        memberId: member!.id,
        tier: tier === "" ? null : Number(tier),
        expiresOn: expires || null,
      });
      if (!res.success) return fail(res.error);
      done("บันทึกระดับแล้ว");
    });

  const remove = () =>
    run(async () => {
      const typed = window.prompt(
        `ลบ ${member!.display_name} พร้อมแต้มและประวัติทั้งหมด กู้คืนไม่ได้\nพิมพ์รหัส ${member!.member_code} เพื่อยืนยัน`
      );
      if (typed === null) return;
      if (typed.trim().toUpperCase() !== member!.member_code.toUpperCase()) return fail("รหัสไม่ตรง ยังไม่ได้ลบ");
      const res = await deleteMember(member!.id);
      if (!res.success) return fail(res.error);
      setResults((list) => list.filter((m) => m.id !== member!.id));
      setMember(null);
      done("ลบสมาชิกแล้ว");
    });

  const search = () =>
    run(async () => {
      setMember(null);
      const res = await searchMembers(query);
      if (!res.data) return fail(res.error);
      setResults(res.data);
      if (res.data.length === 0) fail("ไม่พบสมาชิก");
    });

  function replace(updated: Member) {
    setMember(updated);
    setResults((list) => list.map((m) => (m.id === updated.id ? updated : m)));
  }

  const saveInfo = () =>
    run(async () => {
      const res = await updateMember({ id: member!.id, displayName: name, phoneNumber: phone });
      if (!res.data) return fail(res.error);
      replace(res.data);
      done("บันทึกข้อมูลแล้ว");
    });

  const changePoints = (sign: 1 | -1) =>
    run(async () => {
      const n = Number(amount);
      if (!Number.isInteger(n) || n < 1) return fail("กรอกจำนวนแต้มเป็นจำนวนเต็ม");
      if (!window.confirm(`${sign > 0 ? "เพิ่ม" : "ลบ"} ${n} แต้ม ของ ${member!.display_name}?`)) return;
      const res = await adjustPoints({ memberId: member!.id, delta: sign * n, reason });
      if (res.data === undefined) return fail(res.error);
      replace({ ...member!, total_points: res.data });
      setAmount("");
      setReason("");
      done("ปรับแต้มแล้ว");
    });

  const grant = () =>
    run(async () => {
      if (!window.confirm(`รับเงิน ${ANNUAL_PASS.priceBaht} บาทจาก ${member!.display_name} แล้วใช่ไหม?`)) return;
      const res = await grantLoyaltyMember({ memberId: member!.id, ref });
      if (!res.data) return fail(res.error);
      setRef(newRef());
      setMember(null);
      onGranted?.();
      done(`เปิด Loyalty Card แล้ว ใช้ได้ถึง ${formatThaiDate(res.data)}`);
    });

  return (
    <>
      {toast && <ToastBanner type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <section className={panel}>
        <h2 className="text-base font-bold">{mode === "edit" ? "ค้นหาสมาชิก" : "เพิ่มสมาชิก Loyalty Card"}</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
          <input aria-label="ค้นหา" placeholder="ชื่อ เบอร์โทร หรือรหัสสมาชิก" className={input} value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" disabled={busy} className={button}>ค้นหา</button>
        </form>
        <ul className="divide-y divide-stone-100">
          {results.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => select(m)} className={`min-h-[44px] w-full px-2 text-left text-sm ${member?.id === m.id ? "bg-amber-50" : ""}`}>
                <b>{m.display_name}</b> • {m.member_code} • {m.phone_number} • {formatNumber(m.total_points)} แต้ม
              </button>
            </li>
          ))}
        </ul>
      </section>

      {member && mode === "loyalty" && (
        <section className={panel}>
          <p className="text-sm font-bold">{member.display_name} ({member.member_code})</p>
          <button type="button" disabled={busy} className={button} onClick={() => void grant()}>
            รับเงิน {ANNUAL_PASS.priceBaht} บาท และเปิดบัตร {ANNUAL_PASS.days} วัน
          </button>
        </section>
      )}

      {member && mode === "edit" && (
        <>
          <form className={panel} onSubmit={(e) => { e.preventDefault(); void saveInfo(); }}>
            <h2 className="text-base font-bold">ข้อมูลสมาชิก</h2>
            <label className="block text-xs font-semibold">ชื่อ<input required className={input} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block text-xs font-semibold">เบอร์โทร<input required inputMode="tel" className={input} value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            <button type="submit" disabled={busy} className={button}>บันทึก</button>
          </form>
          <section className={panel}>
            <h2 className="text-base font-bold">แต้ม: {formatNumber(member.total_points)}</h2>
            <input aria-label="จำนวนแต้ม" placeholder="จำนวนแต้ม" type="number" min={1} step={1} className={input} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <input aria-label="เหตุผล" placeholder="เหตุผล (จำเป็น)" maxLength={200} className={input} value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex gap-2">
              <button type="button" disabled={busy} className={button} onClick={() => void changePoints(1)}>+ เพิ่มแต้ม</button>
              <button type="button" disabled={busy} className="min-h-[44px] rounded-xl border border-red-300 px-4 text-sm font-bold text-red-700" onClick={() => void changePoints(-1)}>− ลบแต้ม</button>
            </div>
          </section>
          <section className={panel}>
            <h2 className="text-base font-bold">ระดับสมาชิก (ตั้งโดยแอดมิน)</h2>
            <select aria-label="ระดับ" className={input} value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="">อัตโนมัติตามยอดซื้อ</option>
              {TIERS.map((t, i) => (
                <option key={t.id} value={i}>{t.name}</option>
              ))}
            </select>
            {tier !== "" && (
              <label className="block text-xs font-semibold">
                ใช้ถึงวันที่ (ว่าง = ไม่มีกำหนด)
                <input type="date" className={input} value={expires} onChange={(e) => setExpires(e.target.value)} />
              </label>
            )}
            <button type="button" disabled={busy} className={button} onClick={() => void saveTier()}>บันทึกระดับ</button>
          </section>
          <button type="button" disabled={busy} className="min-h-[44px] w-full rounded-xl border border-red-300 bg-white text-sm font-bold text-red-700" onClick={() => void remove()}>
            ลบสมาชิกออกจากระบบ
          </button>
        </>
      )}
    </>
  );
}
