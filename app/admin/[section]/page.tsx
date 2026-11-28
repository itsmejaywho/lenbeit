import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminNavItems } from "../../../lib/admin-nav";

async function AdminSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = adminNavItems.find(({ href }) => href === `/admin/${section}`);
  if (!item) notFound();

  return <main className="admin-placeholder-page"><h1>{item.label}</h1><p>Coming soon</p></main>;
}

export default function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  return <Suspense fallback={null}><AdminSection params={params} /></Suspense>;
}
