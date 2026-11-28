import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { AdminFrame } from "../../components/admin/AdminFrame";
import { AdminQueueProvider } from "../../components/admin/AdminQueueContext";
import { demoRoleCookie, readDemoRole } from "../../lib/demo-role";
import "./admin.css";

async function StaffWorkspace({ children }: { children: ReactNode }) {
  const role = readDemoRole((await cookies()).get(demoRoleCookie)?.value);
  if (role === "landlord") return null;
  return <AdminQueueProvider role={role}><AdminFrame>{children}</AdminFrame></AdminQueueProvider>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <StaffWorkspace>{children}</StaffWorkspace>
    </Suspense>
  );
}
