import Link from "next/link";
import { MyActivity } from "../../components/admin/StaffActivity";
import { adminQueuePath } from "../../lib/admin-labels";

export default function AdminOverview() {
  return (
    <main className="admin-placeholder-page admin-overview">
      <h1>Overview</h1>
      <Link href={adminQueuePath} className="button button-dark">Open landlord verification</Link>
      <MyActivity />
    </main>
  );
}
