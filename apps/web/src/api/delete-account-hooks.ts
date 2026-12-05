import { DELETE_CONFIRMATION } from "@book-tracking-system/core/account";
import { useReverification } from "@clerk/react";
import { isReverificationCancelledError } from "@clerk/react/errors";
import { useMutation } from "@tanstack/react-query";
import { api } from "./client.ts";

export type DeleteFailure = "cancelled" | "limit" | "scope" | "other";

export class DeleteAccountError extends Error {
  readonly failure: DeleteFailure;

  constructor(failure: DeleteFailure, message: string) {
    super(message);
    this.failure = failure;
  }
}

const reverificationHint = {
  clerk_error: {
    type: "forbidden",
    reason: "reverification-error",
    metadata: { reverification: "strict" },
  },
} as const;

const requestDelete = async () => {
  const result = await api.DELETE("/me", {
    body: { confirmation: DELETE_CONFIRMATION },
  });
  if (result.response.ok) {
    return { deleted: true } as const;
  }
  const code = result.error?.code;
  if (code === "reverification_required") {
    return reverificationHint;
  }
  const title = result.error?.title ?? "The request failed";
  if (code === "deletion_limit_reached") {
    throw new DeleteAccountError("limit", title);
  }
  if (code === "insufficient_scope") {
    throw new DeleteAccountError("scope", title);
  }
  throw new DeleteAccountError("other", title);
};

export function useDeleteAccount() {
  const deleteWithReverification = useReverification(requestDelete);
  return useMutation({
    mutationFn: async () => {
      try {
        await deleteWithReverification();
      } catch (error) {
        if (isReverificationCancelledError(error)) {
          throw new DeleteAccountError(
            "cancelled",
            "You did not confirm it is you. Nothing was deleted.",
          );
        }
        if (error instanceof DeleteAccountError) {
          throw error;
        }
        throw new DeleteAccountError(
          "other",
          "The request failed. Nothing was deleted.",
        );
      }
    },
  });
}
