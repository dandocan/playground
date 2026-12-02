import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getSession } from "@/lib/session";

async function GuestContent({ children }: { children: ReactNode }) {
  // Validated, not just a cookie check: a stale cookie must still show the form.
  if (await getSession()) redirect("/account");
  return children;
}

function GuestFallback() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-48" />
      </CardHeader>
    </Card>
  );
}

// The counterpart of ProtectedPage for sign-in and sign-up: signed-in users are sent to
// /account. Do not use it for forgot-password or reset-password, which stay reachable.
export function GuestPage({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<GuestFallback />}>
      <GuestContent>{children}</GuestContent>
    </Suspense>
  );
}
