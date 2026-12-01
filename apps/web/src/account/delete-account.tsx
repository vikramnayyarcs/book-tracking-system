import { DELETE_CONFIRMATION } from "@book-tracking-system/core/account";
import { useEffect, useRef, useState } from "react";
import {
  DeleteAccountError,
  useDeleteAccount,
} from "../api/delete-account-hooks.ts";
import { useExportVault } from "../api/export-hooks.ts";
import { useSession } from "../auth/session.tsx";
import { Button } from "../ui/button.tsx";
import { useOnline } from "../ui/online.ts";
import { TextField } from "../ui/text-field.tsx";
import { meta } from "../ui/styles.ts";

const failureAdvice = {
  cancelled: "Try again when you are ready to confirm it is you.",
  limit: "Wait one day, then try again.",
  scope: "Use the app, signed in as you, to delete your account.",
  other: "Check your connection and try again.",
} as const;

function Result() {
  const session = useSession();
  const heading = useRef<HTMLHeadingElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  const leave = () => {
    setLeaving(true);
    void session.signOut().catch(() => {
      window.location.assign("/sign-in");
    });
  };

  return (
    <div role="status" className="flex flex-col gap-md">
      <h3
        ref={heading}
        tabIndex={-1}
        className="text-lg font-semibold outline-none"
      >
        Your account is deleted
      </h3>
      <p className="text-ink-muted">
        Your books, notes, insights, photos and sign-in are gone for good. We
        cannot get them back. Sign out to finish.
      </p>
      <div>
        <Button variant="primary" isDisabled={leaving} onPress={leave}>
          {leaving ? "Signing out" : "Sign out"}
        </Button>
      </div>
    </div>
  );
}

export function DeleteAccount() {
  const online = useOnline();
  const exportVault = useExportVault();
  const deleteAccount = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const confirmed = word.trim().toLowerCase() === DELETE_CONFIRMATION;

  if (deleteAccount.isSuccess) {
    return <Result />;
  }

  const failure =
    deleteAccount.error instanceof DeleteAccountError
      ? deleteAccount.error
      : null;

  if (!open) {
    return (
      <>
        <p className="mb-md text-ink-muted">
          Delete your account and everything in it. This cannot be undone.
        </p>
        <Button variant="danger" onPress={() => setOpen(true)}>
          Delete my account
        </Button>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-lg">
      <p className="text-ink-muted">
        This removes your books, sessions, insights, quotes, photos, audio and
        your sign-in for good. We cannot get them back.
      </p>

      <div className="flex flex-col gap-sm">
        <p className={meta}>Step 1 of 2</p>
        <p>Keep a copy of your notes before you go.</p>
        <div>
          <Button
            isDisabled={!online || exportVault.isPending}
            onPress={() => exportVault.mutate()}
          >
            {exportVault.isPending
              ? "Preparing export"
              : "Export your data first"}
          </Button>
        </div>
        {exportVault.isSuccess ? (
          <p role="status" className="text-ink-muted">
            Your export was downloaded.
          </p>
        ) : null}
        {exportVault.isError ? (
          <p role="alert" className="text-danger-subtle-ink">
            {exportVault.error.message}
          </p>
        ) : null}
      </div>

      <form
        className="flex flex-col gap-sm"
        onSubmit={(event) => {
          event.preventDefault();
          if (confirmed && online && !deleteAccount.isPending) {
            deleteAccount.mutate();
          }
        }}
      >
        <p className={meta}>Step 2 of 2</p>
        <TextField
          label={`Type ${DELETE_CONFIRMATION} to confirm`}
          value={word}
          onChange={setWord}
          isDisabled={deleteAccount.isPending}
        />
        <div className="flex flex-wrap gap-sm">
          <Button
            type="submit"
            variant="danger"
            isDisabled={!confirmed || !online || deleteAccount.isPending}
          >
            {deleteAccount.isPending
              ? "Deleting your account"
              : "Delete my account for good"}
          </Button>
          <Button
            isDisabled={deleteAccount.isPending}
            onPress={() => {
              setOpen(false);
              setWord("");
              deleteAccount.reset();
            }}
          >
            Keep my account
          </Button>
        </div>
        {!online ? (
          <p className="text-ink-muted">
            You are offline. Deleting your account needs a connection.
          </p>
        ) : null}
        {failure ? (
          <div
            role="alert"
            className="rounded-md bg-danger-subtle px-md py-sm text-danger-subtle-ink"
          >
            <p className="font-medium">{failure.message}</p>
            <p>{failureAdvice[failure.failure]}</p>
          </div>
        ) : null}
      </form>
    </div>
  );
}
