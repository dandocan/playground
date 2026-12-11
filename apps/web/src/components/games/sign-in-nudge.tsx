import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { withNext } from "@/lib/auth-redirect";
import { findGame } from "@/lib/games/registry";

const link = "font-medium underline underline-offset-4";

// For a player who is not signed in: their record lives in this browser only, so say how to keep it.
// Signing in adds the games played here to the account, and brings them back to the game.
export function SignInNudge() {
  const game = findGame("clue-master")?.href;
  return (
    <Alert>
      <AlertTitle>You are playing as a guest</AlertTitle>
      <AlertDescription>
        Your stats and streak are saved in this browser only.{" "}
        <Link href={withNext("/sign-in", game)} className={link}>
          Sign in
        </Link>{" "}
        or{" "}
        <Link href={withNext("/sign-up", game)} className={link}>
          create an account
        </Link>{" "}
        to keep them and play on other devices.
      </AlertDescription>
    </Alert>
  );
}
