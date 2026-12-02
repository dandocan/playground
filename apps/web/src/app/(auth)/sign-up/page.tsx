import type { Metadata } from "next";
import { GuestPage } from "@/components/auth/guest-page";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <GuestPage>
      <SignUpForm />
    </GuestPage>
  );
}
