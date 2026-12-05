# ADR 0014: Want-to-read books

- Status: Accepted
- Date: 2026-12-05
- Decider: Vikram Nayyar
- Method: owner answers in a desk session on 2026-12-05 (four questions: timing, shape, details, placement)
- Amends: `docs/requirements.md` F3 (shelf statuses)

## Context

The owner saw a book they want to read later and had no place to log it. F3 gives a book three statuses: Reading, Finished and Abandoned. The database enforces this with a check constraint on `app.books.status` (migration `20261121133819_books.sql`). "Want-to-read" appears in the requirements only as a later revenue idea (affiliate links).

## Decision

### Build it before launch

Add it to run 6, the same way as pages per session (#169). Changing the status list costs less now than after real users have data.

### A fourth book status: `want_to_read`

- A want-to-read book is a normal row in `app.books`. It is added through the same flow: barcode scan, search, or manual entry.
- A new migration changes the check constraint to allow `want_to_read`. The applied migration is not edited.
- A want-to-read book has no `started_on` and no `finished_on`.
- A "Start reading" action changes the status to `reading` and sets `started_on` to today.
- Logging a session on a want-to-read book also changes it to `reading`, with `started_on` set to the session date. Capture stays one tap.

### One extra field: where I heard of it

- New nullable column `app.books.heard_from` (text, max 200 characters). Examples: "recommended by Sam", "seen in a bookshop".
- Any status can have this field. It is mostly set on want-to-read books.
- It is user-written text. Treat it like note text: it is never logged, in any environment.

### Its own place on the Shelf

- The Shelf gets a "Want to read" tab or filter.
- Want-to-read books are not in the by-year bookshelf.
- They are not counted in reading stats (`GET /v1/stats`), the activity calendar, or nudges.

### Build order (contract first, one PR each, stacked)

1. `packages/api-contract`: add `want_to_read` to `BookStatus`, add `heardFrom` to the book schemas. Regenerate the types.
2. Migration: constraint change, `heard_from` column, a grant on the new column, seed rows, and a pgTAP test. The existing books RLS policies cover the new column; the cross-user test is extended to it.
3. `packages/core` and the API: validation, the start-reading transition (also on session create), stats exclusion, and Bruno requests.
4. PWA (`pwa-screen` skill): the add-book choice "Want to read", the Shelf tab, the "Start reading" button, Playwright + axe test, and a demo video.

## Consequences

- One more status branch in the shelf, the stats and the session logic. Each needs a test.
- The affiliate-link idea gets a natural place later. It is still out of scope.
- No separate wishlist table, so book lookup and covers are reused.
- Not chosen: a voice note on a want-to-read book. The owner can add a note later through a session once reading starts.
