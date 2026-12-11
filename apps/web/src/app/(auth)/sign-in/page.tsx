import type { Metadata } from "next";
import { GuestPage } from "@/components/auth/guest-page";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <GuestPage searchParams={searchParams}>
      <SignInForm />
    </GuestPage>
  );
}
