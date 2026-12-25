"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Coffee,
  History,
  RefreshCw,
  Sparkles,
  User,
} from "lucide-react";
import { checkOrGetMember } from "@/app/actions/member";
import { useLiff } from "@/components/LiffProvider";
import { MembershipPanel } from "@/components/MembershipPanel";
import type { Membership } from "@/lib/membership";
import { getTier } from "@/lib/membership";
import { RewardsPanel } from "@/components/RewardsPanel";
import type { MemberReward } from "@/types/rewards";
import { ToastBanner } from "@/components/ToastBanner";
import { ROUTES } from "@/lib/constants";
import { publicEnv } from "@/lib/env";
import {
  formatNumber,
  formatThaiDateTime,
  maskPhoneNumber,
} from "@/lib/format";
import type { MemberItems } from "@/types/items";
import { getTierBenefits } from "@/app/actions/club";
import { LoyaltyPanel } from "@/components/LoyaltyPanel";
import type { Member, PointLog } from "@/types/database";

export function MemberCardView() {
  const router = useRouter();
  const { profile, isLoading: liffLoading, error: liffError } = useLiff();

  const [member, setMember] = useState<Member | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [rewards, setRewards] = useState<MemberReward[]>([]);
  const [items, setItems] = useState<MemberItems | null>(null);
  const [benefits, setBenefits] = useState<Record<number, string>>({});
  const [tab, setTab] = useState<"tier" | "loyalty">("tier");
  const [logs, setLogs] = useState<PointLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadMemberData = useCallback(
    async (lineUserId: string, isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const res = await checkOrGetMember(lineUserId);

      if (!res.success) {
        setToast({
          type: "error",
          message: res.error ?? "ไม่สามารถโหลดข้อมูลบัตรสมาชิกได้",
        });
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!res.data?.member) {
        router.replace(ROUTES.home);
        return;
      }

      setMember(res.data.member);
      setLogs(res.data.logs);
      setMembership(res.data.membership);
      setRewards(res.data.rewards);
      setItems(res.data.items);
      void getTierBenefits().then(setBenefits);
      setLoading(false);
      setRefreshing(false);

      if (isManualRefresh) {
        setToast({
          type: "success",
          message: `อัปเดตยอดแต้มล่าสุดแล้ว (${formatNumber(res.data.member.total_points)} แต้ม)`,
        });
      }
    },
    [router]
  );

  useEffect(() => {
    if (liffLoading) return;
    if (!profile) {
      setLoading(false);
      return;
    }
    void loadMemberData(profile.lineUserId, false);
  }, [liffLoading, profile, loadMemberData]);

  if (liffLoading || loading) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md px-4 py-6">
        <div className="space-y-4">
          <div className="h-52 w-full animate-pulse rounded-3xl bg-stone-300" />
          <div className="h-64 w-full animate-pulse rounded-3xl bg-white" />
          <div className="h-44 w-full animate-pulse rounded-3xl bg-white" />
        </div>
      </main>
    );
  }

  if (!member) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-6">
        <ToastBanner
          type="error"
          message={
            liffError ?? toast?.message ?? "ไม่พบข้อมูลบัตรสมาชิก กรุณาลองใหม่"
          }
        />
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md space-y-5 px-4 py-6 pb-20">
      {toast && (
        <ToastBanner
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}

      {/* Virtual Member Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2c1e16] via-[#4a3121] to-[#8a5318] p-6 text-amber-50 shadow-xl shadow-[#2c1e16]/25">
        <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-amber-400/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-14 -left-10 h-36 w-36 rounded-full bg-amber-300/10 blur-xl" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-200">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-amber-200/80">
                Digital Loyalty Card
              </p>
              <h1 className="text-base font-bold text-white">
                {publicEnv.shopName}
              </h1>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold tracking-widest text-amber-200 ring-1 ring-amber-300/30">
            <Sparkles className="h-3 w-3" />
            {membership ? getTier(membership.tier).name.toUpperCase() : "MEMBER"}
          </span>
        </div>

        <div className="relative mt-6 flex items-center gap-3.5">
          {member.avatar_url ? (
            <img
              src={member.avatar_url}
              alt={member.display_name}
              className="h-14 w-14 shrink-0 rounded-full border-2 border-amber-200/70 object-cover shadow"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-amber-200/50 bg-amber-900/60 text-amber-100">
              <User className="h-6 w-6" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">
              {member.display_name}
            </p>
            <p className="text-xs font-medium text-amber-200/80">
              รหัสสมาชิก {member.member_code}
            </p>
          </div>
        </div>

        <div className="relative mt-6 flex items-end justify-between border-t border-white/15 pt-4">
          <div>
            <p className="text-xs font-medium text-amber-200/80">
              ยอดแต้มสะสม
            </p>
            <p className="mt-0.5 text-4xl font-extrabold tracking-tight text-white">
              {formatNumber(member.total_points)}{" "}
              <span className="text-base font-semibold text-amber-200">
                แต้ม
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing || !profile}
            onClick={() => {
              if (profile) void loadMemberData(profile.lineUserId, true);
            }}
            className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/25 active:scale-95 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>อัปเดตยอดแต้ม</span>
          </button>
        </div>
      </section>

      {/* High-Contrast Scannable QR Zone */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 text-black shadow-sm">
        <p className="text-center text-xs font-semibold tracking-wide text-stone-500 uppercase">
          แสดงคิวอาร์โค้ดนี้ให้พนักงานสแกนเพื่อรับแต้ม
        </p>

        <div className="mx-auto my-4 flex w-fit items-center justify-center rounded-2xl border-2 border-stone-100 bg-white p-4">
          <QRCodeSVG
            value={member.member_code}
            size={184}
            level="M"
            bgColor="#ffffff"
            fgColor="#000000"
          />
        </div>

        <div className="text-center">
          <p className="font-mono text-2xl font-extrabold tracking-widest text-black">
            {member.member_code}
          </p>
          <p className="mt-1 text-sm font-medium text-stone-600">
            เบอร์โทร: {maskPhoneNumber(member.phone_number)}
          </p>
        </div>
      </section>

      {membership && (
        <div className="grid grid-cols-2 gap-2">
          {([["tier", "ระดับสมาชิก"], ["loyalty", "Loyalty Card"]] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={tab === key}
              className={`min-h-[44px] rounded-xl text-sm font-bold ${tab === key ? "bg-[#2c1e16] text-amber-50" : "border border-stone-200 bg-white text-[#2c1e16]"}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {membership && (tab === "tier" ? <MembershipPanel membership={membership} benefits={benefits} /> : <LoyaltyPanel membership={membership} />)}

      <RewardsPanel rewards={rewards} items={items} />

      {/* Mini Point History */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-amber-700" />
          <h2 className="text-base font-bold text-[#2c1e16]">
            ประวัติการรับแต้มล่าสุด
          </h2>
        </div>

        {logs.length === 0 ? (
          <div className="rounded-2xl bg-[#faf7f2] px-4 py-6 text-center text-sm text-stone-500">
            ยังไม่มีประวัติการสะสมแต้ม ลองสั่งเครื่องดื่มแก้วโปรดแล้วสแกนรับแต้มเลย!
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#2c1e16]">
                    {log.note ||
                      (log.bill_amount !== null
                        ? `ยอดซื้อ ${formatNumber(log.bill_amount)} บาท`
                        : "สะสมแต้มหน้าร้าน")}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {formatThaiDateTime(log.created_at)}
                    {log.note && log.bill_amount !== null
                      ? ` • บิล ${formatNumber(log.bill_amount)} บาท`
                      : ""}
                  </p>
                </div>

                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                  +{formatNumber(log.points_added)} แต้ม
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
