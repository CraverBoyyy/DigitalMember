"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Delete, Loader2, LockKeyhole } from "lucide-react";
import { verifyStaffPin } from "@/app/actions/staff";
import { ToastBanner } from "@/components/ToastBanner";
import { publicEnv } from "@/lib/env";

interface StaffPinGateProps {
  role?: "staff" | "admin";
  title?: string;
  subtitle?: string;
}

const KEYPAD_NUMBERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function StaffPinGate({
  role = "staff",
  title = "กรอกรหัสพนักงานเพื่อเข้าใช้งาน",
  subtitle = "กรุณาระบุรหัส PIN 6 หลักสำหรับพนักงานร้าน",
}: StaffPinGateProps) {
  const router = useRouter();
  const [pin, setPin] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  async function submitPin(nextPin: string) {
    if (isSubmitting || nextPin.length !== 6) return;
    setIsSubmitting(true);
    setError(null);

    const res = await verifyStaffPin(nextPin, role);
    if (!res.success) {
      setError(res.error ?? "รหัสพนักงานไม่ถูกต้อง");
      setPin("");
      setIsSubmitting(false);
      return;
    }

    router.refresh();
  }

  function handleDigit(digit: string) {
    if (isSubmitting || pin.length >= 6) return;
    setError(null);
    const nextPin = pin + digit;
    setPin(nextPin);
    if (nextPin.length === 6) {
      void submitPin(nextPin);
    }
  }

  function handleBackspace() {
    if (isSubmitting || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    if (isSubmitting) return;
    setPin("");
    setError(null);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#faf7f2] px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200/80 bg-white p-6 shadow-xl shadow-stone-900/5">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2c1e16] text-amber-200 shadow-md">
            {isSubmitting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <LockKeyhole className="h-6 w-6" />
            )}
          </div>
          <p className="text-xs font-semibold tracking-wider text-amber-700 uppercase">
            {publicEnv.shopName}
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#2c1e16]">{title}</h1>
          <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
        </div>

        {/* 6-digit dot indicator */}
        <div
          className="mb-6 flex justify-center gap-3"
          aria-label={`กรอกแล้ว ${pin.length} จาก 6 หลัก`}
        >
          {Array.from({ length: 6 }).map((_, idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition-all ${
                  filled
                    ? "scale-110 border-[#2c1e16] bg-[#2c1e16]"
                    : "border-stone-300 bg-stone-100"
                }`}
              />
            );
          })}
        </div>

        {error && (
          <div className="mb-4">
            <ToastBanner
              type="error"
              message={error}
              onClose={() => setError(null)}
            />
          </div>
        )}

        {/* Tactile numeric keypad */}
        <div className="grid grid-cols-3 gap-3">
          {KEYPAD_NUMBERS.map((num) => (
            <button
              key={num}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleDigit(num)}
              className="flex h-14 min-h-[44px] items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-xl font-semibold text-[#2c1e16] transition hover:bg-amber-50 active:scale-95 disabled:opacity-50"
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClear}
            className="flex h-14 min-h-[44px] items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 transition hover:bg-stone-100 active:scale-95 disabled:opacity-50"
          >
            ล้างค่า
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleDigit("0")}
            className="flex h-14 min-h-[44px] items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-xl font-semibold text-[#2c1e16] transition hover:bg-amber-50 active:scale-95 disabled:opacity-50"
          >
            0
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleBackspace}
            aria-label="ลบตัวเลข"
            className="flex h-14 min-h-[44px] items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-stone-700 transition hover:bg-stone-100 active:scale-95 disabled:opacity-50"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
