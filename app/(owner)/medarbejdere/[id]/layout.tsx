import { notFound } from "next/navigation";
import { requireOwnerSession } from "@/lib/data/session";
import { getCarpenter } from "@/lib/data/users";
import { EmployeeTabs } from "@/components/employees/employee-tabs";
import { ResetPasswordDialog } from "@/components/employees/reset-password-dialog";

export default async function EmployeeLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const employeeId = Number(id);
  if (Number.isNaN(employeeId)) notFound();

  const session = await requireOwnerSession();
  let carpenter;
  try {
    carpenter = await getCarpenter(session, employeeId);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-section-gap">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-headline-lg text-headline-lg text-on-surface">{carpenter.name}</h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">Tømrer &middot; @{carpenter.username}</p>
        </div>
        <ResetPasswordDialog employeeId={employeeId} employeeName={carpenter.name} />
      </div>
      <EmployeeTabs employeeId={employeeId} />
      {children}
    </div>
  );
}
