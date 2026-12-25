import { getOwnerOverview } from "@/app/actions/admin";
import { AdminOverview } from "@/components/AdminOverview";
import { StaffPinGate } from "@/components/StaffPinGate";
import { isAdminAuthenticated } from "@/lib/staff-auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return (
      <StaffPinGate
        role="admin"
        title="ยืนยันตัวตนเจ้าของร้าน"
        subtitle="กรอก PIN เจ้าของร้าน 6 หลัก"
      />
    );
  }

  const overview = await getOwnerOverview();

  return (
    <AdminOverview
      initialData={overview.success ? (overview.data ?? null) : null}
      initialError={overview.success ? null : (overview.error ?? null)}
    />
  );
}
