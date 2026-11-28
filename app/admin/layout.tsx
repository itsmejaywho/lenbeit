import { Suspense, type ReactNode } from "react";
import { AdminFrame } from "../../components/admin/AdminFrame";
import { AdminQueueProvider } from "../../components/admin/AdminQueueContext";
import "./admin.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminQueueProvider><AdminFrame>{children}</AdminFrame></AdminQueueProvider>
    </Suspense>
  );
}
