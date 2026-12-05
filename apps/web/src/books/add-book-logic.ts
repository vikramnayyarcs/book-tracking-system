import type { components } from "@book-tracking-system/api-contract/types";
import { normalizeIsbn } from "@book-tracking-system/core/isbn";

type BookCreate = components["schemas"]["BookCreate"];

export type Draft = {
  isbn: string;
  title: string;
  author: string;
  coverUrl: string;
  pageCount: string;
  heardFrom: string;
};

export const emptyDraft: Draft = {
  isbn: "",
  title: "",
  author: "",
  coverUrl: "",
  pageCount: "",
  heardFrom: "",
};

export function parseIsbn(input: string) {
  return normalizeIsbn(input);
}

export function draftFrom(source: {
  isbn?: string | null;
  title: string;
  author: string | null;
  coverUrl: string | null;
  pageCount: number | null;
}) {
  const draft: Draft = {
    isbn: source.isbn ?? "",
    title: source.title,
    author: source.author ?? "",
    coverUrl: source.coverUrl ?? "",
    pageCount: source.pageCount === null ? "" : String(source.pageCount),
    heardFrom: "",
  };
  return draft;
}

export function draftError(draft: Draft) {
  if (draft.title.trim() === "") return "Enter a title.";
  if (draft.title.trim().length > 300) return "The title is too long.";
  const pages = draft.pageCount.trim();
  if (pages !== "" && !/^[1-9]\d{0,5}$/.test(pages)) {
    return "Enter the page count as a whole number, or leave it empty.";
  }
  if (draft.heardFrom.trim().length > 200) {
    return "Where you heard of it is too long. Use 200 characters or fewer.";
  }
  return null;
}

export function bookBody(draft: Draft, status: "reading" | "want_to_read") {
  const body: BookCreate = { title: draft.title.trim(), status };
  if (status === "want_to_read" && draft.heardFrom.trim() !== "") {
    body.heardFrom = draft.heardFrom.trim();
  }
  if (draft.isbn.trim() !== "") body.isbn = draft.isbn.trim();
  if (draft.author.trim() !== "") body.author = draft.author.trim();
  if (draft.coverUrl.trim() !== "") body.coverUrl = draft.coverUrl.trim();
  if (draft.pageCount.trim() !== "") {
    body.pageCount = Number(draft.pageCount.trim());
  }
  return body;
}

export function scannedIsbn(codes: { rawValue: string }[]) {
  for (const code of codes) {
    const isbn = normalizeIsbn(code.rawValue);
    if (isbn) return isbn;
  }
  return undefined;
}
