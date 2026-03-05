import { Suspense } from "react";
import LoginClient from "./LoginClient";

export default function PrivateLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginClient />
    </Suspense>
  );
}
