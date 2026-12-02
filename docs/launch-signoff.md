# Launch sign-off (phase 5a)

**DRAFT, owner review.**

One checklist of what only the owner can do before the first beta invite (ADR 0012, "Production review"). Tick each box when done. Every link below was checked to exist on 2026-12-02.

## A. Production review (items 1 to 4)

- [ ] **1. Security review (ADR 0010, `vulnerability-scanner`).**
  Reports: [web scan](security/2026-11-22-web-scan.md), [pre-launch review](security/2026-11-26-pre-launch-review.md). Fixes merged: #185 (push endpoints), #186 (audio length), #187 (atomic session claim), #190 (the review record), #202 (PR risk: auth wiring and dependency files are red; closes #188), #204 (monthly AI spend budget; closes #189).
  You: read both reports. For each item under "Accepted" (5 in the pre-launch review, 3 in the web scan), agree it is acceptable or open an issue. Tick when you accept them.
- [ ] **2. Load tests ([docs/load-testing.md](load-testing.md), PR #191, scripts in `test/load/`).**
  You: (a) dev: install k6, create seeded test tokens, run `k6 run ... test/load/dev.js` as shown in "Dev". It is about 10 times beta traffic on non-AI routes. If the Cloudflare IP rate limit blocks it, a dev-only WAF allow rule must go in Terraform first (separate PR). (b) production: run the 1-minute `test/load/smoke.js` with one seeded production test user. Pass means every check passes, under 1% failed requests and p95 under 1.5 s. Write the numbers in a comment on #191.
- [ ] **3. DeepEval against production's model ([docs/eval-production-model.md](eval-production-model.md), PR #193).**
  Not run yet: the Groq free tier rate-limited it. Open `needs-owner` issue: #192.
  You: give the Groq key a paid or developer tier, or pick a quiet hour. Then run Option A (CI) or Option B (local) from "How to run it". A rate-limit message is not a pass. Record the scores in the doc's "Results" section and close #192.
- [ ] **4. Supabase restore drill ([docs/restore-drill.md](restore-drill.md), PR #183).**
  You: follow the six steps. Never use in-place restore. Confirm production is not on the Free plan (no restorable backups there). Decide on PITR and record it in an ADR. Fill in the "Drill log".

## B. Other owner steps from run 6

- [ ] **Clerk reverification setting** ([infra/clerk-checklist.md](../infra/clerk-checklist.md)).
  Account deletion needs a Clerk reverification within 10 minutes (ADR 0012). The checklist has no row for it yet. You: in the Clerk dashboard, confirm reverification works with a 10-minute window, then add one row to the checklist (Clerk is the one place where settings are changed by hand).
- [ ] **Grafana alert contact email.** See [docs/secrets.md](secrets.md), row `GRAFANA_ALERT_EMAIL`. You: run `gh secret set GRAFANA_ALERT_EMAIL` with the address that receives alerts. If it stays unset, Terraform skips the alerts and the dashboard.
- [ ] **Merge red PR #226 (account deletion screen).** https://github.com/vikramnayyarcs/book-tracking-system/pull/226. You: read the Risk note, watch the demo video, merge when CI is green.
- [ ] **Merge red PR #220 (fix for #216: old tokens after account deletion).** https://github.com/vikramnayyarcs/book-tracking-system/pull/220. You: read the Risk note and merge. #216 closes with it. Merge #220 before or with #226 so a deleted account cannot come back.
- [ ] **Review the privacy policy draft** ([apps/site/content/legal/privacy-policy.md](../apps/site/content/legal/privacy-policy.md), PR #177, merged). You: read it against the real data flows (Clerk, Supabase eu-west-2, Groq, embeddings provider, Grafana, Cloudflare). The contact line is a placeholder until phase 5b.
- [ ] **Watch issue #180** (api job crashed with SIGABRT in the nudge-sender test). https://github.com/vikramnayyarcs/book-tracking-system/issues/180. You: do nothing now. If the crash comes back in CI, comment on #180 with the run link. If it stays quiet, close it.

## Done

When every box is ticked, phase 5a is signed off. Phase 5b (name, domain, public site) needs its own grill and brief.
