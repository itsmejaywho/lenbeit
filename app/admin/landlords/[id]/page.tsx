import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReviewDetail } from "../../../../components/admin/ReviewDetail";
import { adminSubmissions } from "../../../../lib/admin-placeholder";

async function Submission({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!adminSubmissions.some((submission) => submission.id === id)) notFound();
  return <ReviewDetail id={id} />;
}

export default function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={null}><Submission params={params} /></Suspense>;
}
