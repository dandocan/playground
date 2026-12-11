import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNextPath } from "@/lib/auth-redirect";
import { getSession } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Exported for its test only.
export async function GuestContent({
  children,
  searchParams,
}: {
  children: ReactNode;
  searchParams?: SearchParams;
}) {
  // Validated, not just a cookie check: a stale cookie must still show the form.
  if (await getSession()) {
    // Back to the page the visitor came from, when `next` says so and it is safe.
    redirect(safeNextPath((await searchParams)?.next));
  }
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

// The counterpart of ProtectedPage for sign-in and sign-up: signed-in users are sent to the
// `next` page of the URL (see safeNextPath), or /account. Pass the page's `searchParams` so it can
// be read. Do not use it for forgot-password or reset-password, which stay reachable.
export function GuestPage({
  children,
  searchParams,
}: {
  children: ReactNode;
  searchParams?: SearchParams;
}) {
  return (
    <Suspense fallback={<GuestFallback />}>
      <GuestContent searchParams={searchParams}>{children}</GuestContent>
    </Suspense>
  );
}
