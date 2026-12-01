import { SignIn } from "@clerk/react";
import { brand } from "@book-tracking-system/core/brand";
import { Navigate, useSearch } from "@tanstack/react-router";
import { signInConfigured, useSession } from "../auth/session.tsx";

export function SignInPage() {
  const session = useSession();
  const { deleted } = useSearch({ strict: false });

  if (session.isLoaded && session.isSignedIn) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-narrow flex-col items-center justify-center gap-lg bg-surface px-md py-xl text-ink">
      <h1 className="text-2xl font-medium">Sign in to {brand.name}</h1>
      {deleted === true ? (
        <p
          role="status"
          className="rounded-md bg-accent-subtle px-md py-sm text-accent-subtle-ink"
        >
          Your account is deleted. Your books, notes, photos and sign-in are
          gone for good.
        </p>
      ) : null}
      {signInConfigured ? (
        <SignIn routing="path" path="/sign-in" fallbackRedirectUrl="/" />
      ) : (
        <p className="rounded-md bg-danger-subtle px-md py-sm text-danger-subtle-ink">
          Sign-in is not set up in this build.
        </p>
      )}
    </main>
  );
}
