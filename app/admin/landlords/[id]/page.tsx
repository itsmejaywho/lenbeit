import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReviewDetail } from "../../../../components/admin/ReviewDetail";
import { ReviewHistory } from "../../../../components/admin/ReviewHistory";
import { DetailCard } from "../../../../components/ui/DetailCard";
import { DetailField } from "../../../../components/ui/DetailField";
import { PeopleIcon } from "../../../../components/ui/icons";
import { adminQueuePath } from "../../../../lib/admin-labels";
import { adminSubmissions } from "../../../../lib/admin-placeholder";
import { can } from "../../../../lib/admin-roles";
import { mockSubscriptions } from "../../../../lib/admin-subscriptions-placeholder";
import { demoRoleCookie, readDemoRole } from "../../../../lib/demo-role";

async function Submission({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (adminSubmissions.some((submission) => submission.id === id)) return <ReviewDetail id={id} />;

  const landlord = mockSubscriptions.find(({ landlordId }) => landlordId === id);
  if (!landlord) notFound();
  // UX only. TODO: The backend must authorize access to the landlord account and its audit history on every request.
  const role = readDemoRole((await cookies()).get(demoRoleCookie)?.value);
  if (role === "landlord" || !can({ role }, "view_subscriptions")) redirect(adminQueuePath);

  return (
    <main className="admin-review-detail">
      <header className="admin-review-detail-heading">
        <Link className="admin-text-link" href="/admin#subscriptions">Back to subscriptions</Link>
        <h1>{landlord.landlordName}</h1>
      </header>
      <DetailCard icon={<PeopleIcon />} title="Landlord account">
        <DetailField label="Email" value={landlord.email} />
      </DetailCard>
      <ReviewHistory submissionId={id} />
    </main>
  );
}

export default function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={null}><Submission params={params} /></Suspense>;
}
