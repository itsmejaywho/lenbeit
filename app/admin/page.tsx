import { OverviewSubscriptions } from "../../components/admin/OverviewSubscriptions";
import { OverviewVerification } from "../../components/admin/OverviewVerification";
import { OverviewActivity } from "../../components/admin/StaffActivity";
import "./overview.css";
import "./overview-subscriptions.css";
import "./subscription-detail.css";

export default function AdminOverview() {
  return (
    <main className="admin-placeholder-page admin-overview">
      <h1>Overview</h1>
      <OverviewVerification />
      <OverviewSubscriptions />
      <OverviewActivity />
    </main>
  );
}
