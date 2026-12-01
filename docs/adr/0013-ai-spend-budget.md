# ADR 0013: Per-user monthly AI spend budget

- Status: Accepted
- Date: 2026-11-27
- Decider: Vikram Nayyar
- Method: owner reply on issue #189 ("limit to maybe £5 each, document clearly and can fix later")

## Context

The pre-launch security review (task 5.1, ADR 0010) found three AI routes with no per-user monthly cap (OWASP LLM10, unbounded consumption):

- `POST /v1/quote-photos/{id}/ocr`: one vision call per photo. No usage is recorded and no plan limit applies.
- `POST /v1/books/{id}/reflections`: one text call per book and stage. Tokens are recorded but never checked.
- `POST /v1/sessions` with typed notes, then `/process`: extraction runs on text for any tier. Tokens are recorded but not limited.

`/ask` and voice minutes are already limited. A signed-in free user can run the three routes above in a loop. That can raise the Groq bill, or use up the shared Groq token limit so the AI fails for everyone.

## Decision

Add a per-user monthly AI spend budget of about £5 per tier. Before each AI call, the API checks the user's spend for the month from `app.usage` (`ai_input_tokens` and `ai_output_tokens` are already recorded) and refuses the call when the budget is used up. OCR calls must also record usage, because they record none today.

This is not built yet. It will be built later as a normal contract-first change: `packages/api-contract` first, then the check in `packages/core`, then the thin handlers, with a cross-user test and a Bruno request.

The exact numbers and the per-tier split (Free and Plus) are not final. Confirm them with the owner when the work starts, because the limit changes `PLANS` and the Free and Plus offer.

### Interim mitigation

Until the budget exists:

- A spending cap on the Groq account.
- The per-IP WAF rate limit on the API.

## Consequences

- The cost risk stays open until the budget is built. The Groq spending cap bounds the worst case but cannot tell users apart: one abusive user can still cause an outage for others once the cap is reached.
- The WAF limit is per IP, so a user with several IPs can get around it.
- Revisit sooner if Groq spend or token-limit errors rise during the pilot.
- Follow-up work is tracked in a separate issue that refers to this ADR. Issue #189 stays open until the budget ships.

## Implementation (issue #200)

Built as decided. The numbers the owner did not change from "about £5 each":

- Budget: 500 pence a month on both Free and Plus (`PLANS.*.aiBudgetPence` in `packages/core/src/plans.ts`). Plus has a bigger voice and vault offer, but the same AI spend cap. Change the numbers there to split the tiers later.
- Spend is estimated from the tokens in `app.usage`, priced at 25p per million input tokens and 100p per million output tokens (`AI_PRICE_PENCE_PER_MILLION_TOKENS`). These are deliberately high for the cheapest models, so the cap errs on the safe side. Revisit them when the model changes.
- The month is the UTC calendar month, the same as the other usage counters.
- Checked before: photo OCR, reflections, and `/sessions/{id}/process` (typed and voice notes; voice also still has its own minute limits). `/ask` keeps its question limit and is not checked against the budget.
- Refusal: `403` problem with code `tier_limit_reached` and detail `ai_budget_reached`. The OCR route also deletes the uploaded photo when it refuses.
- OCR now records its tokens in `app.usage`.
- A call that is already running when the budget is crossed finishes, so spend can go over the budget by one call.
