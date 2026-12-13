# Gotchas

Log a trap the moment a debugging detour ends, so nobody (human or AI) hits it twice. Newest first.

## 2026-12-13: GitHub blocks `pull_request_target` in public repositories

**Since 2026-12-02, every `pull_request_target` run in a public repository ends in `startup_failure` unless an Actions event policy allows it, so PR risk stopped labelling PRs with no error in our code.** The GitHub Terraform provider (6.13.0) cannot set event policies, and settings change only through Terraform, so `pr-risk.yml` now runs on `workflow_run` after CI, which also runs the workflow from `main`. Do not add new `pull_request_target` workflows.

## 2026-12-13: Node 24.22.3 aborts on concurrent WebCrypto AES-GCM under MSW

**On Node 24.22.3, two or more concurrent `encryptPayload` calls whose requests go through MSW's patched `fetch` kill the process with SIGABRT ("Assertion failed: errors->Empty()" in `CipherJob<AESCipherTraits>::ToResult`); this crashed the `api` job in `nudge-sender.test.ts` (#180).** It is a Node bug, not ours: the same loop is clean with real `fetch`, with sends one at a time, and on Node 24.24.0 and 26.15.0. Vitest already runs tests in forked processes (`forks` is the default), so changing `pool` does not help. Fix: `.nvmrc` and `scripts/cloud-setup.sh` pin Node 24.24.0. Pin an exact version in `.nvmrc`, because `24` lets setup-node use whatever 24.x the runner has cached.

## 2026-12-01: a plain `<a href>` in the PWA reloads the whole app

**The empty-shelf "Add a book" used `<a href="/books/new">`, so it did a full page load and dropped in-memory state; nothing failed, so only a QA run found it (#218).** Use the router `Link` for every in-app route, and prove it in Playwright by setting a `window` marker before the click and checking it survives.

## 2026-12-01: a text "v" caret in the status select fails axe

**The status select drew its caret as the text "v" inside the button, so the visible label ("Reading v") no longer matched the accessible name and axe reported `label-content-name-mismatch` on any shelf with books (#219).** Draw the caret as an `svg` with `aria-hidden`, never as text.

## 2026-11-21: Groq vision calls need `max_tokens` on the free tier
**`qwen/qwen3.8-27b` counts a default of 2048 output tokens against a 1000 output-tokens-per-minute limit, so every vision call without `max_tokens` fails with 429 "Request too large", and input is capped at 7000 tokens a minute (about 5 page photos).**
Fix: `groqVision` sends `max_tokens: 800`. The OCR eval script waits and retries on 429 because its three images together exceed the input limit. Also, Python `urllib` gets a Cloudflare 403 (code 1010) from `api.groq.com`; use Node `fetch` or curl.

## 2026-11-21: deploying a function needs `--yes` in CI
**Supabase CLI 3.x asks for confirmation before deploying a function; in CI (no terminal) it prints "Nothing was changed" and exits 1, so every dev deploy after 18:19 failed without deploying the API.**
Fix: pass `--yes`, as the migrations job's `db push` already does.

Format:

```
## YYYY-MM-DD: short title
**The trap in one bold sentence.**
Fix: what to do instead.
```

## 2026-11-21: Supabase CLI v3 `db push` targets the local database by default
**In CLI v3, `supabase db push` pushes to the local stack unless told otherwise, so after `supabase link` in CI it fails with "connect ECONNREFUSED 127.0.0.1:54322".**
Fix: `supabase db push --remote --yes`. `--remote` targets the linked project (`--linked` is deprecated) and `--yes` confirms the hosted change in a non-interactive run. Seed files are pushed only with `--include-seed`.

## 2026-11-21: Cloud image's Node 22 shadows the pinned Node 24
**In cloud sessions `/opt/node22/bin` comes before `/usr/local/bin` on PATH, and npm's `#!/usr/bin/env node` shebang picks that Node 22 even when you call `/usr/local/bin/npm`, so `npm ci` failed the `engines` check and stopped the setup script.**
Fix: `scripts/cloud-setup.sh` puts `/usr/local/bin` first on its own PATH, links `node`, `npm`, `npx` and `corepack` in any earlier folder to the pinned ones, and adds `/usr/local/bin` to the front of PATH through `CLAUDE_ENV_FILE`.

## 2026-11-21: Supabase provider orphans a project when legacy_api_keys_enabled is set
**With `legacy_api_keys_enabled = true`, `supabase_project` creates the project, then fails a second call ("JWT based legacy (anon, service_role) API keys are already enabled"), so Terraform never records the project and the next apply fails with "already exists".**
Fix: leave `legacy_api_keys_enabled` unset (it is deprecated, and legacy keys are on by default for new projects). Adopt an orphaned project with an `import` block using its project ref; resources created earlier in the failed apply, such as `random_password`, are already in state.

## 2026-11-21: Cloud sessions can use GitHub tools that Bash hooks never see
**Claude Code cloud sessions have built-in GitHub MCP tools (`mcp__github__*`, including merge and workflow tools), and a PreToolUse hook matched on `Bash|PowerShell` does not run for them.**
Fix: guard MCP tools separately. `block-github-tool-merges` matches `mcp__github__.*`, and `permissions.deny` in `.claude/settings.json` lists the merge and workflow tools.

## 2026-11-20: R2 must be enabled by hand, and its S3 endpoint lags
**Creating an R2 bucket fails with 403 "Please enable R2 through the Cloudflare Dashboard" (code 10042) until R2 is switched on for the account, and right after that the account's S3 endpoint fails TLS handshakes for about 30 seconds.**
Fix: enable R2 once in the dashboard (R2 Object Storage, Get started); it is an account sign-up step, not a setting Terraform can manage. The bootstrap workflow retries the state migration for up to a minute to ride out the endpoint delay.

## 2026-11-20: Old gh versions fail on pr edit and pr view
**`gh` 2.51 and earlier fail on `gh pr edit` and some `gh pr view` calls with "Projects (classic) is being deprecated", because they still query a removed GraphQL field.**
Fix: `winget upgrade GitHub.cli`. Until then, use the REST API, for example `gh api -X PATCH repos/<owner>/<repo>/pulls/<n> -f base=main`. In Git Bash, drop the leading slash from `gh api` paths, or they are rewritten as Windows file paths.

## 2026-11-20: VS Code opened from GitHub Desktop keeps an old PATH
**VS Code launched from GitHub Desktop ("Open in Visual Studio Code") inherits GitHub Desktop's environment, so tools installed after GitHub Desktop started (winget installs, PATH edits) stay invisible to Claude Code, its hooks and its MCP servers, even after restarting VS Code.**
Fix: quit GitHub Desktop and VS Code, then reopen. Check with `gitleaks version` in a new VS Code terminal. Symptoms: hooks report a tool as missing, or an MCP server fails with "Connection closed".

## 2026-11-20: Stacked PRs merge into their base branch, not main
**A PR whose base is another PR's branch merges into that branch; if the lower PR merged first and its branch was not deleted, the upper PR's commits never reach `main`.**
Fix: after a lower PR merges, retarget the next one with `gh pr edit <n> --base main` before merging it. "Automatically delete head branches" in repo settings (managed by Terraform) makes GitHub retarget automatically.

## 2026-11-21: `clerk config pull` cannot run in CI with a secret key
**The Clerk CLI's `config pull` talks to Clerk's Platform API and needs a browser (OAuth) login; `CLERK_SECRET_KEY` only unlocks `clerk api` (the Backend API), so a CI job built on `config pull` fails.**
Fix: `scripts/clerk/check.ts` reads `GET /v1/instance` with the secret key and the public Frontend API `GET /v1/environment`, and compares them with `infra/clerk-checklist.md`. The Supabase integration cannot be read through either API, so it stays a manual checklist item.

## 2026-11-21: Storage blocks direct deletes from `storage.objects`
**A `delete from storage.objects` in SQL raises "Direct deletion from storage tables is not allowed" (trigger `storage.protect_delete`), so a pgTAP test of the delete policy fails before RLS is even checked.**
Fix: in the test, run `set local storage.allow_delete_query = 'true';` before the delete. The API deletes objects through the Storage API, never with SQL. The storage policies check only the first path segment, so a name such as `alice/../bob/x` stays in alice's folder; the Phase 3 API must reject `.` and `..` segments.

## 2026-11-21: `astro preview` backgrounds itself in agent sessions
**Astro 7 starts `astro preview` as a background daemon when it detects an AI agent session (for example Claude Code), so the command exits at once and Playwright's `webServer` fails with "Process from config.webServer exited early".**
Fix: pass `--ignore-lock` (`playwright.config.ts` does), which keeps the server in the foreground. Stop a stray daemon with `npx astro preview stop` from `apps/site`.

## 2026-11-21: local Supabase stack will not start in cloud sessions
**The cloud session cannot start the local Supabase stack, because the agent proxy blocks the ghcr.io image blobs.** Run the pgTAP and API tests in CI; locally, check the harness against a Node shim of the Hono app.

## 2026-11-21: the edge wrapper is not typechecked
**`supabase/functions/api/index.ts` runs on Deno, so `npm run typecheck` does not cover it, and a missing import shows up only as a runtime `ReferenceError` in `supabase functions serve`.**
Fix: after editing the wrapper, check every identifier it uses is imported; the `api` CI job prints the last 40 lines of the function log when the function does not start.

## 2026-11-21: `npm:postgres` does not work in Supabase Edge Functions
**postgres.js from npm fails in the Edge Runtime with `ERR_NOT_IMPLEMENTED: LibuvStreamWrap.prototype.useUserBuffer`, so every query returns a 500.**
Fix: the function's `deno.json` import map points `postgres` at the Deno build, `https://deno.land/x/postgresjs`, which has the same API. Node (tests, tooling) still uses the npm package.

## 2026-11-21: DeepEval usefulness scores swing between judges

**The same extraction scored 0.3 to 1.0 per sample on usefulness depending on the Groq judge, while faithfulness stayed at 1.0 everywhere.** `packages/core/evals/run_evals.py` fails a run on any faithfulness, count, quote or verbatim-quote miss, and on a usefulness mean below 0.5, not on single usefulness scores. The Groq free tier also answers 429 often during a run; the judge waits for `Retry-After` and continues.

**Supabase signed upload URLs are valid for two hours and the time cannot be changed.** The API reports `expiresInSeconds: 7200` and the real limit on how long a client may upload is the tier's longest note, checked when the URL is requested.

## 2026-11-21: the Open Library fixture is a verbatim recording of a public catalogue record

**`packages/core/src/fixtures/open-library-isbn.json` is the live response for ISBN 9780140328721, not hand-written data; an invented ISBN returns no record, so the lookup cannot be recorded from one.** The record holds public catalogue data only, no user data. Record it again with `curl -sL "https://openlibrary.org/api/books?bibkeys=ISBN:9780140328721&format=json&jscmd=data"` when the API shape changes.

## 2026-11-21: MSW cannot catch a `fetch` that a client captured before `server.listen()`

**A client built with `fetch: f = fetch` keeps the original `fetch`, so tests that construct it at module or `describe` level skip the MSW handlers and hit the real network.** The Groq clients now default to `(input, init) => fetch(input, init)`, which reads the global at call time.

## 2026-11-21: MSW in the test process cannot reach the Edge Function

**The `api` function runs in the Supabase Edge Runtime container, so MSW in the Vitest process never sees its Groq calls.** `test/api/groq-stand-in.ts` is a small HTTP server in the test process that replays the recorded Groq fixtures; CI points the function's `GROQ_URL` at it through `host.docker.internal:54390`. The stand-in is only up while `voice.test.ts` runs, and API test files run one at a time (`fileParallelism: false`), so the "provider unreachable" test in `processing.test.ts` still sees a refused connection.

## 2026-11-22: a Vault upsert cannot be one `case` expression

**`vault.create_secret` returns a uuid and `vault.update_secret` returns void, so `select case when ... then update_secret(...) else create_secret(...) end` fails with "CASE types uuid and void cannot be matched".** Use a `do` block with `perform` for each branch, as the "Upsert the jobs settings into Vault" step in `deploy-dev.yml` does.

## 2026-11-22: the local Edge Runtime cannot start behind the sandbox proxy

**In a cloud session, `supabase functions serve` fails with "invalid peer certificate: UnknownIssuer" because the container cannot trust the proxy's CA when it downloads npm packages.** CI is unaffected. To test route logic in a cloud session, run `createApp` in a small Node server against the local database and point `API_BASE_URL` at it.

## 2026-11-21: lint-after-edit hook reports a plugin clash that `npm run lint` does not

**The `lint-after-edit` hook can fail with "Plugin name 'landmines-structure' is already registered" on every edit, while `npm run lint` passes.**

Fix: ignore the hook message and run `npm run lint` yourself; it is the real check that CI repeats.

## 2026-11-21: `excluded.col` in an upsert needs SELECT on that column

**`insert ... on conflict do update set x = excluded.x` fails (a 500 from the API) when the role has column-limited grants and no `select` on `x`, because reading `excluded.x` counts as reading the column.**

Fix: set the column from the bound parameter (`set x = ${value}`) instead of `excluded.x`; see `savePushSubscription` in `packages/core/src/nudge.ts`.

## 2026-11-21: the lint-after-edit hook can fail in a worktree with a duplicate Landmines plugin name

**In a git worktree the hook may print "Plugin name landmines-structure is already registered" and block edits while `npm run lint` passes.** Run `npm run lint` from the worktree root and trust that result.

## 2026-11-22: Node aborts on a WebCrypto AES decrypt of a body that came through MSW fetch

**In a Vitest test, decrypting a Web Push body captured by an MSW handler with `crypto.subtle.decrypt` killed the worker (SIGABRT, "Assertion failed: errors->Empty()") even though the bytes were valid.**

Fix: round-trip `encryptPayload` directly in the test, and use MSW only to check headers, status codes and body length; see `packages/core/src/webpush.test.ts`.

## 2026-11-21: ask the vault retrieves with an OR query and a similarity floor

**`websearch_to_tsquery` ANDs every word, so a natural question like "what have I read about leadership?" matches nothing, and a vector ranker with no floor always returns its nearest rows.** `packages/core/src/ask.ts` builds an OR `to_tsquery` from the question words, and the vector ranker keeps only insights with cosine similarity of at least 0.8 (`VECTOR_MIN_SIMILARITY`, untuned for gte-small; tune it with real data). When the Edge function cannot embed the question, retrieval falls back to full-text only.

**The model passed the faithfulness and citation evals only after the prompt asked for one claim per note with a verbatim `evidence` phrase.** Free-text answers with `[n]` markers dropped citations, and a note that shared one word with the question still produced an answer (gpt-oss-20b failed 3 of 7 cases). The server now checks each evidence phrase against its note, drops claims that fail, and builds the `[n]` markers itself.

## 2026-11-22: the API role cannot write `insights.embedding`

**`authenticated` has no update grant on `app.insights.embedding` (pgTAP proves it), so an embedding written inside `withUser` fails with 42501.** Embeddings are saved through the privileged pool (`db.embeddings.save`) after the user's transaction commits, guarded by `where text = ...` so a newer edit is never overwritten. A trigger clears `embedding` when `text` changes, so a failed re-embed leaves null for the backfill, never a stale vector.

## 2026-11-22: `max-w-md` is 1rem when the theme names spacing tokens

**In Tailwind v4, `max-w-md` resolves to `--spacing-md` when the theme defines a spacing token called `md`, so `max-w-md` became 1rem and `max-w-3xl` 4rem, and every page collapsed to one word per line.** Fix: width limits come from `--container-*` tokens in `apps/web/src/styles/tokens.css` (`max-w-narrow`, `max-w-page`); `test/e2e/web/sign-in.test.ts` checks the column is wider than 300px on a phone.

## 2026-11-22: Clerk's development-mode footer fails axe colour contrast

**On a Clerk development instance, `<SignIn />` shows an orange "Development mode / Secured by" footer at 3.04:1 contrast, so every axe check on the sign-in page fails.** Fix: `appearance={{ options: { unsafe_disableDevelopmentModeWarnings: true } }}` on `ClerkProvider`. Production instances never show the footer. Do not exclude Clerk's elements from axe instead; that would hide real problems in the form.

## 2026-11-22: Playwright cannot click a React Aria radio by its role

**React Aria renders the radio input hidden under its `<label>`, so `getByRole("radio").click()` waits until the test times out with "label intercepts pointer events".** Click the visible label text instead: `page.getByText("Type a note", { exact: true }).click()`.

## 2026-11-22: a sticky bottom nav fails the axe target-size check

**A `sticky bottom-0` nav overlays the content under it, so axe reports any button scrolled beneath it as "partially obscured" (WCAG 2.5.8).** The app shell is now a `h-dvh` column: the content area scrolls and the nav sits below it instead of over it.

## 2026-11-22: two web E2E files cannot start the Groq stand-in at once

**Playwright ran two test files in parallel workers, and each `beforeAll` started the Groq stand-in on port 54390, so the second failed with EADDRINUSE.** The Edge function reaches the stand-in at one fixed port, so `playwright.web.config.ts` sets `workers: 1`.

## 2026-11-26: a piped `terraform plan` hides a state-lock failure

**`terraform plan ... | tee plan.txt` without `set -o pipefail` exits with `tee`'s status, so a lock error passed the Plan step and Apply failed later with `stat dev.tfplan: no such file`.** Fix: `set -o pipefail` before any piped plan, and `-lock-timeout=5m` on every plan and apply so a run waits for the lock instead of failing. `scripts/workflow-checks/terraform-steps.test.ts` checks both.

## 2026-11-26: `runner.temp` in job-level `env` makes the whole workflow invalid

**The `runner` context exists only inside steps, so `KEY_CHECK_RESULTS: ${{ runner.temp }}/...` under `jobs.<id>.env` made GitHub reject `key-check.yml`; every PR showed a 0s red run named after the file path, with no jobs.** Set step-only contexts (`runner`, `steps`) in each step's `env`, not the job's.

## 2026-11-26: a cancelled CI run left the dev state locked

**CI used `cancel-in-progress: true`, so a new push killed `plan-dev` mid-plan and the R2 state lock was never released; every later plan failed with `Error acquiring the state lock` (412 PreconditionFailed).** `plan-dev` now runs in its own `plan-dev.yml` with `cancel-in-progress: false`, and `scripts/workflow-checks/terraform-steps.test.ts` fails any Terraform workflow that cancels in progress. A lock left behind already needs `terraform force-unlock <ID>` with the dev backend credentials.

## 2026-11-26: navigating away while routed API calls run fails the test

**A test that loaded `/books/<id>` and then at once called `page.goto` to `/finish` cancelled the first page's API calls mid-flight, so the `routeStack` handler's `route.fulfill` threw "Fetch response has been disposed" and failed the test.** Go straight to the page under test (`openBook(page, id, "/finish")`) instead of loading one page and leaving it before its requests finish. The same handler also throws `route.fetch: Test ended.` when a test finishes while the app still has a request in flight, so every web test file that calls `routeStack` runs `page.unrouteAll({ behavior: "ignoreErrors" })` in `afterEach`.

## 2026-11-30: API tests could not get a freshly verified Clerk session

**Sessions made with the Backend API (`POST /sessions`) carry `fva: [99999, -1]`, so `DELETE /v1/me` always answered 403 `reverification_required`.** `freshSessionTokenFor` in `test/api/clerk.ts` signs in with a sign-in ticket through the dev frontend API (the same path `@clerk/testing` uses), which gives `fva: [0, -1]`. Clerk allows only a few ticket sign-ins per 10 minutes (429, `retry-after 600`), so use it only for users that call an endpoint needing a fresh session; other users keep `sessionTokenFor`.

## 2026-11-30: Node `fetch` ignores the cloud session proxy

**In a cloud session, Node's built-in `fetch` fails with `getaddrinfo ENOTFOUND` for allowed hosts, because it does not read `HTTPS_PROXY` by default.** Run Node with `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`, and `NO_PROXY=127.0.0.1,localhost` so calls to the local stack skip the proxy. CI has no proxy and needs none of this.

## 2026-12-01: a token issued before account deletion recreated the user

**Every authenticated request calls `app.ensure_user`, so a token issued before an account deletion recreated the user row for up to 60 seconds.** Deletion now records the id in `app.deleted_users` (pruned after 1 day), and `ensure_user` refuses it with SQLSTATE `BT401`, which the API turns into 401.

## 2026-12-01: sign-out deleted the service worker precache

**`clearDeviceData` deleted every Cache Storage entry, including the Workbox precache, so after sign-out the active service worker had no app shell and the PWA could not open offline until the next deploy.** It now deletes every cache except names containing `precache`; `runtimeCaching` is empty, so nothing else is cached. The e2e test in `test/e2e/web/shell.test.ts` checks it.

**Postgres full-text search with the `english` config treats an unbroken Japanese or Chinese run as one token, so a word inside it never matches.** `searchVault` in `packages/core/src/search.ts` adds a `strpos` substring match when the query contains Han, Hiragana or Katakana, and builds the snippet in TypeScript because `ts_headline` finds nothing there.

## 2026-12-10: `signInAs` reloaded the page right after Clerk signed in and sometimes saw no session

**`signInAs` called `page.goto("/")` straight after `clerk.signIn`, which aborted the app's own redirect from `/sign-in` and cold-loaded Clerk a second time against the dev Frontend API; when that second load was slow or raced the session write, the app showed no `Main` navigation within 5 s (one of 101 tests, always at `export.test.ts:72`, passing on re-run).** Fix: `signInAs` no longer reloads. `clerk.signIn` already waits until `Clerk.user` is set, and `SignInPage` navigates to `/` by itself once signed in, so the helper waits with `page.waitForURL("**/")` and then for the `Main` navigation. Do not add retries or a longer timeout for this; if the failure comes back, read `error-context.md` from the artifact to see whether the page was on `/sign-in`.

## 2026-12-11: test helpers called Clerk on every setup, so two PR runs on one dev instance hit 429

**`sessionTokenFor` looked up the user, created a session and minted a token on every call (3 Clerk requests, 6 per test file), so two PR runs sharing the Clerk dev instance got `429` from `GET /users` and `POST /sessions`.** Fix: `test/api/clerk.ts` now keeps each user id, session id and token in a per-run cache file (`BT_CLERK_CACHE_FILE`, set by the Vitest and Playwright global setups, shared by every file and worker), reuses a token until 20 s before it expires, and mints new tokens on the existing session. Both global setups print `Clerk requests this run: N` so a rise is visible in the CI log. Do not add retries or sleeps for a 429; cut the calls instead.
