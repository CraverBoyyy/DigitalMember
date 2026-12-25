import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberManager } from "@/components/MemberManager";
import { ROUTES } from "@/lib/constants";
import { isAdminAuthenticated } from "@/lib/staff-auth";

export const dynamic = "force-dynamic";

export default async function AdminMembersPage() {
  if (!(await isAdminAuthenticated())) redirect(ROUTES.admin);
  return (
    <main className="mx-auto min-h-dvh max-w-2xl space-y-4 px-4 py-6">
      <Link href={ROUTES.admin} className="text-sm font-semibold underline">← กลับหน้า Admin</Link>
      <h1 className="text-lg font-bold">จัดการสมาชิกและแต้ม</h1>
      <MemberManager mode="edit" />
    </main>
  );
}
