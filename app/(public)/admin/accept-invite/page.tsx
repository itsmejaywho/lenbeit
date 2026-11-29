import { Suspense } from "react";
import { AcceptInvite } from "../../../../components/auth/AcceptInvite";

export default function AcceptInvitePage() {
  return <Suspense fallback={null}><AcceptInvite /></Suspense>;
}
