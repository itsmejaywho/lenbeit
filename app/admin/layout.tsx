import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AdminFrame } from "../../components/admin/AdminFrame";
import { AdminQueueProvider } from "../../components/admin/AdminQueueContext";
import { demoRoleCookie } from "../../lib/demo-role";
import "./admin.css";

async function AdminAccess({ children }: { children: ReactNode }) {
  // TODO: Verify the authenticated admin role on every backend request. This cookie only controls the local demo.
  if (process.env.NODE_ENV !== "development" || (await cookies()).get(demoRoleCookie)?.value !== "admin") {
    redirect("/dashboard");
  }

  return <AdminQueueProvider><AdminFrame>{children}</AdminFrame></AdminQueueProvider>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}><AdminAccess>{children}</AdminAccess></Suspense>;
}
