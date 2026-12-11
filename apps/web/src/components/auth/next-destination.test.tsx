import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { getSession } from "@/lib/session";
import { GuestContent } from "./guest-page";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  search: new URLSearchParams(),
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push, refresh: navigation.refresh }),
  useSearchParams: () => navigation.search,
  redirect: navigation.redirect,
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn(), social: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));
vi.mock("@/lib/session", () => ({ getSession: vi.fn() }));

const signInEmail = vi.mocked(authClient.signIn.email);
const signInSocial = vi.mocked(authClient.signIn.social);
const signUpEmail = vi.mocked(authClient.signUp.email);
const session = vi.mocked(getSession);

const comeFrom = (next?: string) => {
  navigation.search = new URLSearchParams(next === undefined ? "" : { next });
};

beforeEach(() => {
  vi.clearAllMocks();
  signInEmail.mockResolvedValue({ data: {}, error: null } as never);
  signInSocial.mockResolvedValue({ data: {}, error: null } as never);
  signUpEmail.mockResolvedValue({ data: {}, error: null } as never);
  comeFrom();
});

async function fillSignIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Password"), "correct horse");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("sign-in form destination", () => {
  it("goes back to the page the visitor came from", async () => {
    comeFrom("/games/clue-master");
    const user = userEvent.setup();
    render(<SignInForm />);

    await fillSignIn(user);

    expect(signInEmail).toHaveBeenCalledWith(
      expect.objectContaining({ callbackURL: "/games/clue-master" }),
    );
    expect(navigation.push).toHaveBeenCalledWith("/games/clue-master");
  });

  it.each([undefined, "//evil.com", "https://evil.com", "/api/auth/sign-out", "/sign-in"])(
    "goes to the account page for %j",
    async (next) => {
      comeFrom(next);
      const user = userEvent.setup();
      render(<SignInForm />);

      await fillSignIn(user);

      expect(signInEmail).toHaveBeenCalledWith(expect.objectContaining({ callbackURL: "/account" }));
      expect(navigation.push).toHaveBeenCalledWith("/account");
    },
  );

  it("uses it for the social buttons, and carries it to the sign-up page", async () => {
    comeFrom("/games/clue-master");
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(signInSocial).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "/games/clue-master",
    });
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute(
      "href",
      "/sign-up?next=%2Fgames%2Fclue-master",
    );
  });

  it("does not put an unsafe value in a link, or in the social callback", async () => {
    comeFrom("//evil.com");
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.click(screen.getByRole("button", { name: "Continue with GitHub" }));

    expect(signInSocial).toHaveBeenCalledWith({ provider: "github", callbackURL: "/account" });
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
  });
});

describe("sign-up form destination", () => {
  it("sends the verification link back to the page the visitor came from, and keeps it on the way back", async () => {
    comeFrom("/games/clue-master");
    const user = userEvent.setup();
    render(<SignUpForm />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fgames%2Fclue-master",
    );

    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Sign up" }));

    expect(signUpEmail).toHaveBeenCalledWith(
      expect.objectContaining({ callbackURL: "/games/clue-master" }),
    );
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fgames%2Fclue-master",
    );
  });

  it("falls back to the account page for an unsafe value", async () => {
    comeFrom("javascript:alert(1)");
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Sign up" }));

    expect(signUpEmail).toHaveBeenCalledWith(expect.objectContaining({ callbackURL: "/account" }));
  });
});

describe("guest page for a signed-in visitor", () => {
  const signedIn = { user: { id: "u1" } } as Awaited<ReturnType<typeof getSession>>;

  it("sends them back to the page they came from", async () => {
    session.mockResolvedValue(signedIn);

    await expect(
      GuestContent({ children: "form", searchParams: Promise.resolve({ next: "/games/clue-master" }) }),
    ).rejects.toThrow("REDIRECT /games/clue-master");
  });

  it.each([{}, { next: "//evil.com" }, { next: ["/games", "/x"] }, { next: "/sign-in" }])(
    "sends them to the account page for %j",
    async (params) => {
      session.mockResolvedValue(signedIn);

      await expect(
        GuestContent({ children: "form", searchParams: Promise.resolve(params) }),
      ).rejects.toThrow("REDIRECT /account");
      await expect(GuestContent({ children: "form" })).rejects.toThrow("REDIRECT /account");
    },
  );

  it("shows the form to a visitor who is not signed in", async () => {
    session.mockResolvedValue(null);

    await expect(
      GuestContent({ children: "form", searchParams: Promise.resolve({ next: "/games" }) }),
    ).resolves.toBe("form");
    expect(navigation.redirect).not.toHaveBeenCalled();
  });
});