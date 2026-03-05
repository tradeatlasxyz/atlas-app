import { Suspense } from "react";
import StakingPageClient from "./StakingPageClient";

export default function StakingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <StakingPageClient />
    </Suspense>
  );
}
