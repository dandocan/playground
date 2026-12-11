import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/components/auth/user-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSession } from "@/lib/session";

async function HeaderActions() {
  const session = await getSession();
  if (session) {
    return <UserMenu name={session.user.name} email={session.user.email} />;
  }
  return (
    <>
      <Button asChild variant="ghost">
        <Link href="/sign-in">Sign in</Link>
      </Button>
      <Button asChild>
        <Link href="/sign-up">Sign up</Link>
      </Button>
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="flex h-14 items-center justify-between border-b px-4">
      <Link href="/" className="font-semibold">
        Playground
      </Link>
      <nav className="flex items-center gap-2">
        <Button asChild variant="ghost">
          <Link href="/games">Games</Link>
        </Button>
        {/* The session is read per request, so it streams in behind the static shell. */}
        <Suspense fallback={<Skeleton className="h-9 w-24" />}>
          <HeaderActions />
        </Suspense>
      </nav>
    </header>
  );
}
