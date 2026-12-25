"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Coffee,
  LogOut,
  RefreshCw,
  ScanLine,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { getOwnerOverview } from "@/app/actions/admin";
import { logoutStaff } from "@/app/actions/staff";
import { AdminBenefits } from "@/components/AdminBenefits";
import { AdminItems } from "@/components/AdminItems";
import { AdminRewards } from "@/components/AdminRewards";
import { TierBadge } from "@/components/TierBadge";
import { getTier, TIERS } from "@/lib/membership";
import { ToastBanner } from "@/components/ToastBanner";
import { ROUTES } from "@/lib/constants";
import { publicEnv } from "@/lib/env";
import {
  formatNumber,
  formatPhoneNumber,
  formatThaiDate,
} from "@/lib/format";
import type { OwnerOverviewData } from "@/types/database";

interface AdminOverviewProps {
  initialData: OwnerOverviewData | null;
  initialError?: string | null;
}

export function AdminOverview({
  initialData,
  initialError = null,
}: AdminOverviewProps) {
  const router = useRouter();
  const [data, setData] = useState<OwnerOverviewData | null>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [tab, setTab] = useState<"overview" | "reward" | "benefits">("overview");

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setError(null);

    const res = await getOwnerOverview();
    setRefreshing(false);

    if (!res.success || !res.data) {
      setError(res.error ?? "ไม่สามารถโหลดข้อมูลล่าสุดได้");
      return;
    }

    setData(res.data);
  }

  async function handleLogout() {
    await logoutStaff("admin");
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-[#faf7f2] pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2c1e16] text-amber-200">
              <Coffee className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#2c1e16]">
                {publicEnv.shopName}
              </p>
              <p className="text-[11px] font-medium text-amber-700">
                Owner Overview • ภาพรวมสมาชิกและแต้มสะสม
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">รีเฟรช</span>
            </button>

            <Link
              href={ROUTES.staff}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2c1e16] px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-[#3f2c21]"
            >
              <ScanLine className="h-4 w-4 text-amber-300" />
              <span>กลับไปสแกน</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">ล็อก</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        {error && (
          <ToastBanner
            type="error"
            message={error}
            onClose={() => setError(null)}
          />
        )}

        <nav className="flex flex-wrap gap-2">
          {([["overview", "ภาพรวม"], ["reward", "Reward"], ["benefits", "สิทธิประโยชน์"]] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={tab === key}
              className={`min-h-[44px] rounded-xl px-4 text-sm font-bold ${tab === key ? "bg-[#2c1e16] text-amber-50" : "border border-stone-200 bg-white"}`}>
              {label}
            </button>
          ))}
          <Link href="/admin/loyalty" className="flex min-h-[44px] items-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold">
            Loyalty Card
          </Link>
          <Link href="/admin/members" className="flex min-h-[44px] items-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold">
            จัดการสมาชิก/แต้ม
          </Link>
        </nav>

        {tab === "reward" && (
          <>
            <AdminRewards />
            <AdminItems />
          </>
        )}
        {tab === "benefits" && <AdminBenefits />}
        {tab === "overview" && (<>
        {/* 3 KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-stone-500">
                สมาชิกทั้งหมด
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#2c1e16]">
              {data ? formatNumber(data.totalMembers) : "-"}{" "}
              <span className="text-sm font-semibold text-stone-500">คน</span>
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-stone-500">
                แต้มที่แจกวันนี้
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-emerald-700">
              {data ? formatNumber(data.pointsIssuedToday) : "-"}{" "}
              <span className="text-sm font-semibold text-stone-500">แต้ม</span>
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-stone-500">
                รายการสแกนวันนี้
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-stone-100 text-[#2c1e16]">
                <ScanLine className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#2c1e16]">
              {data ? formatNumber(data.scanTransactionsToday) : "-"}{" "}
              <span className="text-sm font-semibold text-stone-500">ครั้ง</span>
            </p>
          </div>
        </section>

        {data?.membershipStats && (
          <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-[#2c1e16]">ระดับสมาชิก (ปีนี้)</h2>
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {TIERS.map((tier, i) => (
                <div key={tier.id} className="rounded-2xl bg-[#faf7f2] p-3 text-center">
                  <TierBadge tier={tier} />
                  <p className="mt-2 text-2xl font-extrabold">
                    {formatNumber(data.membershipStats!.tierCounts[i])}
                  </p>
                </div>
              ))}
              <div className="rounded-2xl bg-amber-50 p-3 text-center">
                <p className="text-[11px] font-bold text-amber-900">Loyalty Card</p>
                <p className="mt-2 text-2xl font-extrabold">
                  {formatNumber(data.membershipStats.activePasses)}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Recent 20 Members */}
        <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
          <div className="border-b border-stone-100 px-5 py-4">
            <h2 className="text-base font-bold text-[#2c1e16]">
              สมาชิกล่าสุด (20 อันดับแรก)
            </h2>
            <p className="text-xs text-stone-500">
              ฐานข้อมูลลูกค้าของร้านที่เชื่อมต่อผ่าน LINE OA / LIFF
            </p>
          </div>

          {!data || data.recentMembers.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-stone-500">
              ยังไม่มีข้อมูลสมาชิกในระบบ
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 bg-stone-50 text-xs font-semibold text-stone-600">
                    <tr>
                      <th className="px-5 py-3">ชื่อลูกค้า</th>
                      <th className="px-4 py-3">เบอร์โทรศัพท์</th>
                      <th className="px-4 py-3">รหัสสมาชิก</th>
                      <th className="px-4 py-3 text-right">แต้มสะสม</th>
                      <th className="px-5 py-3 text-right">วันที่สมัคร</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {data.recentMembers.map((member) => (
                      <tr
                        key={member.id}
                        className="transition hover:bg-[#faf7f2]/70"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {member.avatar_url ? (
                              <img
                                src={member.avatar_url}
                                alt={member.display_name}
                                className="h-9 w-9 shrink-0 rounded-full border border-stone-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                                <User className="h-4 w-4" />
                              </div>
                            )}
                            <span className="font-semibold text-[#2c1e16]">
                              {member.display_name}
                            </span>
                            {member.tier !== undefined && (
                              <TierBadge tier={getTier(member.tier)} />
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-stone-600">
                          {formatPhoneNumber(member.phone_number)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-stone-700">
                          {member.member_code}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-amber-800">
                          {formatNumber(member.total_points)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs text-stone-500">
                          {formatThaiDate(member.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <ul className="divide-y divide-stone-100 md:hidden">
                {data.recentMembers.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {member.avatar_url ? (
                        <img
                          src={member.avatar_url}
                          alt={member.display_name}
                          className="h-10 w-10 shrink-0 rounded-full border border-stone-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#2c1e16]">
                          {member.display_name}
                        </p>
                        <p className="text-xs text-stone-500">
                          {formatPhoneNumber(member.phone_number)} •{" "}
                          {member.member_code}
                        </p>
                        {member.tier !== undefined && (
                          <TierBadge tier={getTier(member.tier)} />
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-base font-extrabold text-amber-800">
                        {formatNumber(member.total_points)} แต้ม
                      </p>
                      <p className="text-[11px] text-stone-400">
                        {formatThaiDate(member.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        </>)}
      </main>
    </div>
  );
}
