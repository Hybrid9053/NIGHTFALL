import { Suspense } from "react";
import { AuthFrame, AuthFrameFallback } from "@/components/auth/auth-frame";

/** Auth pages read the locale cookie / session at request time, so they stream behind Suspense. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AuthFrameFallback />}>
      <AuthFrame>{children}</AuthFrame>
    </Suspense>
  );
}
