"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Calculator,
  CheckCircle2,
  Coffee,
  Loader2,
  LogOut,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  earnMemberPoints,
  findMemberForStaff,
  logoutStaff,
  sellAnnualPass,
} from "@/app/actions/staff";
import { TierBadge } from "@/components/TierBadge";
import { ANNUAL_PASS, applyDiscount, getDiscountPercent, getTier } from "@/lib/membership";
import { ToastBanner } from "@/components/ToastBanner";
import {
  BAHT_PER_POINT,
  MAX_POINTS,
  MIN_POINTS,
  POINT_PRESETS,
  ROUTES,
} from "@/lib/constants";
import { formatRewardDiscount } from "@/types/rewards";
import { publicEnv } from "@/lib/env";
import { formatNumber, formatPhoneNumber, formatThaiDate } from "@/lib/format";
import type { AddMemberPointsResult, MemberWithMembership } from "@/types/database";

const QrScannerBox = dynamic(
  () => import("@/components/QrScannerBox").then((m) => m.QrScannerBox),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-stone-200 bg-stone-100 text-sm text-stone-500">
        กำลังเตรียมกล้องสแกน QR...
      </div>
    ),
  }
);

export function StaffWorkspace() {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searching, setSearching] = useState<boolean>(false);
  const [selectedMember, setSelectedMember] = useState<MemberWithMembership | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [points, setPoints] = useState<string>("1");
  const [billAmount, setBillAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [rewardId, setRewardId] = useState<string>("");
  const [submittingPoints, setSubmittingPoints] = useState<boolean>(false);

  const [successResult, setSuccessResult] = useState<{
    pointsAdded: number;
    result: AddMemberPointsResult & { paid: number; reward_used: boolean; membership: MemberWithMembership["membership"] };
    upgraded: boolean;
  } | null>(null);

  const membership = selectedMember?.membership ?? null;
  const discount = membership ? getDiscountPercent(membership) : 0;

  const [sellingPass, setSellingPass] = useState(false);
  // เลขอ้างอิงคงเดิมจนกว่าจะขายสำเร็จ กันการกดซ้ำหรือลองใหม่แล้วได้อายุเกิน
  const [passRef, setPassRef] = useState<string>("");

  async function handleSellPass() {
    if (!selectedMember || sellingPass) return;
    const ok = window.confirm(
      `รับเงิน ${ANNUAL_PASS.priceBaht} บาทจาก ${selectedMember.display_name} แล้วใช่ไหม?`
    );
    if (!ok) return;

    setSellingPass(true);
    setErrorMessage(null);
    const res = await sellAnnualPass({ memberId: selectedMember.id, paymentRef: passRef });
    setSellingPass(false);

    if (!res.success || !res.data) {
      setErrorMessage(res.error ?? "เปิดบัตรรายปีไม่สำเร็จ");
      return;
    }
    const updated = res.data;
    setSelectedMember((m) => (m ? { ...m, membership: updated } : m));
    setPassRef(`counter-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  }

  const reward = selectedMember?.rewards.find((r) => r.id === rewardId) ?? null;

  /** ยอดเก็บจริง: ส่วนลดบัตรกับ Reward ไม่บวกกัน ใช้อันที่จ่ายน้อยกว่า */
  function amountDue(bill: number) {
    const byCard = applyDiscount(bill, discount);
    if (!reward) return byCard;
    const byReward =
      reward.discount_type === "percent"
        ? applyDiscount(bill, Number(reward.discount_value))
        : Math.max(bill - Number(reward.discount_value), 0);
    return Math.min(byCard, byReward);
  }

  async function lookupMember(query: string) {
    const trimmed = query.trim();
    if (!trimmed || searching) return;

    setSearching(true);
    setErrorMessage(null);

    const res = await findMemberForStaff(trimmed);
    setSearching(false);

    if (!res.success || !res.data) {
      setErrorMessage(res.error ?? "ไม่พบข้อมูลสมาชิก");
      return;
    }

    setSelectedMember(res.data);
    setRewardId("");
    setPassRef(`counter-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    setPoints("1");
    setBillAmount("");
    setNote("");
  }

  async function handleManualSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await lookupMember(searchQuery);
  }

  function handleAutoCalcPoints() {
    // คิดแต้มจากยอดที่จ่ายจริงหลังหักส่วนลด
    const parsedBill = amountDue(Number(billAmount));
    if (!Number.isFinite(parsedBill) || parsedBill < BAHT_PER_POINT) {
      setErrorMessage(`ยอดหลังหักส่วนลดต้องอย่างน้อย ${BAHT_PER_POINT} บาทเพื่อคำนวณอัตโนมัติ`);
      return;
    }
    const calculated = Math.min(
      MAX_POINTS,
      Math.max(MIN_POINTS, Math.floor(parsedBill / BAHT_PER_POINT))
    );
    setPoints(String(calculated));
    setErrorMessage(null);
  }

  async function handleConfirmPoints() {
    if (!selectedMember || submittingPoints) return;

    const numericPoints = Number(points);
    if (
      !Number.isInteger(numericPoints) ||
      numericPoints < MIN_POINTS ||
      numericPoints > MAX_POINTS
    ) {
      setErrorMessage(
        `กรุณาระบุจำนวนแต้มระหว่าง ${MIN_POINTS} ถึง ${MAX_POINTS} แต้ม`
      );
      return;
    }

    const parsedBill = Number(billAmount);
    if (!Number.isFinite(parsedBill) || parsedBill <= 0) {
      setErrorMessage("กรุณากรอกยอดบิลให้ถูกต้อง");
      return;
    }

    setSubmittingPoints(true);
    setErrorMessage(null);

    const res = await earnMemberPoints({
      memberId: selectedMember.id,
      points: numericPoints,
      billAmount: parsedBill,
      note: note.trim() || null,
      rewardId: rewardId || null,
    });

    setSubmittingPoints(false);

    if (!res.success || !res.data) {
      setErrorMessage(res.error ?? "ไม่สามารถเพิ่มแต้มได้");
      return;
    }

    setSuccessResult({
      pointsAdded: numericPoints,
      result: res.data,
      upgraded: (res.data.membership?.tier ?? 0) > (membership?.tier ?? 0),
    });
  }

  function handleResetForNextCustomer() {
    setSuccessResult(null);
    setSelectedMember(null);
    setSearchQuery("");
    setPoints("1");
    setBillAmount("");
    setNote("");
    setRewardId("");
    setErrorMessage(null);
  }

  async function handleLogout() {
    await logoutStaff();
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-[#faf7f2] pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2c1e16] text-amber-200">
              <Coffee className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#2c1e16]">
                {publicEnv.shopName}
              </p>
              <p className="text-[11px] font-medium text-amber-700">
                โหมดพนักงาน • สแกนสะสมแต้ม
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={ROUTES.admin}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-[#2c1e16] transition hover:bg-stone-100"
            >
              <BarChart3 className="h-4 w-4 text-amber-700" />
              <span>ภาพรวมร้าน</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
              <span>ล็อก</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        {errorMessage && (
          <ToastBanner
            type="error"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* QR Scanner */}
        {!selectedMember && (
          <QrScannerBox
            onScanCode={(code) => {
              setSearchQuery(code);
              void lookupMember(code);
            }}
            disabled={searching}
          />
        )}

        {/* Manual Search */}
        <form
          onSubmit={handleManualSearch}
          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
        >
          <label
            htmlFor="staff-member-search"
            className="mb-2 block text-xs font-semibold text-stone-600"
          >
            ค้นหาด้วยเบอร์โทร หรือ รหัสสมาชิก
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="staff-member-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="เช่น 0812345678 หรือ MEM-123456"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-3 pl-10 text-base text-[#2c1e16] placeholder:text-stone-400 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2c1e16] px-4 text-sm font-semibold text-amber-50 transition hover:bg-[#3f2c21] disabled:opacity-50"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>ค้นหา</span>
              )}
            </button>
          </div>
        </form>

        {/* Quick Point Action Card */}
        {selectedMember && (
          <section className="rounded-3xl border border-amber-200 bg-white p-5 shadow-lg shadow-stone-900/5">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-stone-100 pb-4">
              <div className="flex min-w-0 items-center gap-3">
                {selectedMember.avatar_url ? (
                  <img
                    src={selectedMember.avatar_url}
                    alt={selectedMember.display_name}
                    className="h-14 w-14 shrink-0 rounded-full border border-stone-200 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                    <User className="h-6 w-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-[#2c1e16]">
                    {selectedMember.display_name}
                  </p>
                  <p className="text-xs font-medium text-stone-500">
                    {selectedMember.member_code} •{" "}
                    {formatPhoneNumber(selectedMember.phone_number)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetForNextCustomer}
                aria-label="ยกเลิกลูกค้าคนนี้"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Current Points */}
            <div className="mb-5 flex items-center justify-between rounded-2xl bg-[#faf7f2] px-4 py-3">
              <span className="text-sm font-medium text-stone-600">
                แต้มสะสมปัจจุบัน
              </span>
              <span className="text-2xl font-extrabold text-amber-800">
                {formatNumber(selectedMember.total_points)} แต้ม
              </span>
            </div>

            {membership && (
              <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div className="flex items-center justify-between">
                  <TierBadge tier={getTier(membership.tier)} />
                  <span className="text-2xl font-extrabold text-emerald-700">
                    ส่วนลด {discount}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  {membership.passEndsAt
                    ? `บัตรรายปีถึง ${formatThaiDate(membership.passEndsAt)}`
                    : "ไม่มีบัตรรายปี"} • ยอดซื้อปีนี้{" "}
                  {formatNumber(membership.yearSpend)} บาท
                </p>
                {Number(billAmount) > 0 && (
                  <p className="mt-2 text-base font-bold text-[#2c1e16]">
                    เก็บเงิน {formatNumber(amountDue(Number(billAmount)))} บาท
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleSellPass}
                  disabled={sellingPass}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white text-sm font-bold text-emerald-800 disabled:opacity-50"
                >
                  {sellingPass && <Loader2 className="h-4 w-4 animate-spin" />}
                  {membership.passEndsAt ? "ต่ออายุบัตรรายปี" : "ขายบัตรรายปี"} {ANNUAL_PASS.priceBaht} บาท
                </button>
              </div>
            )}

            {membership?.cards.map((c) => (
              <p key={`${c.name}-${c.endsAt}`} className="mb-3 text-sm font-semibold text-[#2c1e16]">
                {c.name}: ลด {c.discountPercent}% ถึง {formatThaiDate(c.endsAt)}
              </p>
            ))}

            {selectedMember.rewards.length > 0 && (
              <label className="mb-4 block text-xs font-semibold text-stone-600">
                ใช้ Reward
                <select
                  value={rewardId}
                  onChange={(e) => setRewardId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base"
                >
                  <option value="">ไม่ใช้</option>
                  {selectedMember.rewards.map((r) => (
                    <option
                      key={r.id}
                      value={r.id}
                      disabled={r.points_cost > selectedMember.total_points}
                    >
                      {r.name} ({formatRewardDiscount(r)}
                      {r.points_cost > 0 ? `, ${r.points_cost} แต้ม` : ""})
                    </option>
                  ))}
                </select>
                {reward && Number(billAmount) > 0 &&
                  amountDue(Number(billAmount)) === applyDiscount(Number(billAmount), discount) && (
                    <span className="mt-1 block text-amber-800">
                      ส่วนลดบัตรดีกว่าหรือเท่ากัน จะไม่ตัดสิทธิ์ Reward
                    </span>
                  )}
              </label>
            )}

            {/* Preset Buttons */}
            <div className="mb-4">
              <p className="mb-2 text-xs font-semibold text-stone-600">
                เลือกจำนวนแต้มด่วน
              </p>
              <div className="grid grid-cols-4 gap-2">
                {POINT_PRESETS.map((preset) => {
                  const isActive = Number(points) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPoints(String(preset))}
                      className={`min-h-[48px] rounded-2xl border text-sm font-bold transition active:scale-95 ${
                        isActive
                          ? "border-amber-700 bg-amber-600 text-white shadow-sm"
                          : "border-stone-200 bg-stone-50 text-[#2c1e16] hover:bg-amber-50"
                      }`}
                    >
                      +{preset} แต้ม
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Points Input */}
            <div className="mb-4">
              <label
                htmlFor="custom-points"
                className="mb-1.5 block text-xs font-semibold text-stone-600"
              >
                หรือระบุจำนวนแต้มเอง ({MIN_POINTS}–{MAX_POINTS})
              </label>
              <input
                id="custom-points"
                type="number"
                inputMode="numeric"
                min={MIN_POINTS}
                max={MAX_POINTS}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-base font-bold text-[#2c1e16] focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 focus:outline-none"
              />
            </div>

            {/* Bill & Note */}
            <div className="mb-5">
                <div className="mt-3 space-y-3 rounded-2xl border border-stone-200 bg-[#faf7f2] p-3.5">
                  <div>
                    <label
                      htmlFor="bill-amount"
                      className="mb-1 block text-xs font-semibold text-stone-600"
                    >
                      ยอดบิลก่อนส่วนลด (บาท) *
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        id="bill-amount"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={billAmount}
                        onChange={(e) => setBillAmount(e.target.value)}
                        placeholder="เช่น 150"
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 text-base text-[#2c1e16] focus:border-amber-600 focus:outline-none sm:flex-1"
                      />
                      <button
                        type="button"
                        onClick={handleAutoCalcPoints}
                        className="flex min-h-[44px] w-full items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 sm:w-auto sm:shrink-0"
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        <span>ทุก {BAHT_PER_POINT} บ. = 1 แต้ม</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="point-note"
                      className="mb-1 block text-xs font-semibold text-stone-600"
                    >
                      หมายเหตุ
                    </label>
                    <input
                      id="point-note"
                      type="text"
                      maxLength={200}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="เช่น อเมริกาโน่เย็น + ครัวซองต์"
                      className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-base text-[#2c1e16] focus:border-amber-600 focus:outline-none"
                    />
                  </div>
                </div>
            </div>

            {/* Confirm CTA */}
            <button
              type="button"
              disabled={submittingPoints || !(Number(billAmount) > 0)}
              onClick={handleConfirmPoints}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2c1e16] px-5 py-3.5 text-base font-bold text-amber-50 shadow-lg shadow-[#2c1e16]/20 transition hover:bg-[#3f2c21] active:scale-[0.99] disabled:opacity-50"
            >
              {submittingPoints ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>กำลังบันทึกแต้ม...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5 text-amber-300" />
                  <span>ยืนยันเพิ่ม +{points || 0} แต้ม</span>
                </>
              )}
            </button>
          </section>
        )}
      </main>

      {/* Success Feedback Modal */}
      {successResult && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>

            <h2 className="text-xl font-bold text-[#2c1e16]">
              เพิ่ม +{formatNumber(successResult.pointsAdded)} แต้มสำเร็จ!
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              คุณ {successResult.result.display_name}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#2c1e16]">
              ยอดที่ต้องเก็บ {formatNumber(successResult.result.paid)} บาท
            </p>
            {successResult.result.reward_used && (
              <p className="mt-1 text-sm text-emerald-700">ใช้ Reward แล้ว</p>
            )}
            {successResult.upgraded && successResult.result.membership && (
              <p className="mt-2 text-sm font-bold text-amber-800">
                เลื่อนเป็น {getTier(successResult.result.membership.tier).name} card แล้ว
              </p>
            )}

            <div className="my-5 rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200">
              <p className="text-xs font-medium text-emerald-800">
                ยอดรวมใหม่
              </p>
              <p className="text-3xl font-extrabold text-emerald-700">
                {formatNumber(successResult.result.new_total_points)} แต้ม
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetForNextCustomer}
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#2c1e16] px-5 py-3 text-base font-bold text-amber-50 transition hover:bg-[#3f2c21] active:scale-95"
            >
              สแกนคนถัดไป
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
