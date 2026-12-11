import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const link = "font-medium underline underline-offset-4";

// For a player who is not signed in: their record lives in this browser only, so say how to keep it.
// Signing in adds the games played here to the account.
export function SignInNudge() {
  return (
    <Alert>
      <AlertTitle>You are playing as a guest</AlertTitle>
      <AlertDescription>
        Your stats and streak are saved in this browser only.{" "}
        <Link href="/sign-in" className={link}>
          Sign in
        </Link>{" "}
        or{" "}
        <Link href="/sign-up" className={link}>
          create an account
        </Link>{" "}
        to keep them and play on other devices.
      </AlertDescription>
    </Alert>
  );
}
