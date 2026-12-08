# ID-JAG: Console first, Show details = Agent + Evidence

**Date / owner:** 2026-12-08 / curtismu7
**Scope:** `feat/agent-evidence`; Tier 2; one reviewed, draft, unmerged PR.
**Status:** **BLOCKED: kit, `ConsoleViews` not published.** Shared main does not contain `ConsoleViews`; closed, unmerged PR #1162 does not unblock this lab. Do not hand-build Console or substitute `ConsumerViews`.

## What and why

The lab must open on the standard **Console**. **Show details** must open **Agent + Evidence** on the same run. Until the shared Console is available, `/details` carries the provisional Agent + Evidence implementation and `/` is an explicit blocked page with a link to open it. The existing playground, secondary pages, Story, presenter mode, authentication, talk track and branding remain.

## Console contract, pending the shared component

- Introduction, four numbered steps and a collapsed **Understand the APIs** guide using example hosts.
- Five prompts are the existing engine's actual operations: account data through ID-JAG; replayed ID-JAG; tampered signature; different redeeming client; and a scope not granted. Do not advertise bearer, mTLS, PoP, missing-claim or federation scenarios that this adapter does not run.
- **Console presets fill the composer and auto-submit; used presets remain highlighted. Typed prompts require Send.** This supersedes the older shared preset-only-send wording for Console. Agent + Evidence's **All prompts** dropdown remains fill-then-Send unless its specification changes.
- Request-flow diagram, Chat and Activity; separate Request/Response disclosures; collapsible/resizable Activity and token panels. Tokens use shared `TokensView` / `RawToken`, never a lab token viewer. No lab CSS puts `overflow` or fixed `max-height` on `.agentcol__dock`.
- Both views share the same agent conversation and run: switching never re-runs or resets it.

## Agent + Evidence contract, implemented here

- `AgentColumn` left and `EvidenceColumn` right, stacking on small screens; the current mode has a **MOCK** or **REAL** badge.
- The five existing prompts are grouped in one accessible **All prompts** `<select>`. Selecting fills the composer without sending; typed input and Send work as before. Empty submissions and duplicate sends while running are refused. Start over clears the run and ignores an in-flight reply.
- **Sequence**, **Movie reel**, **Topology**, **Tokens**, **Flow**, the Decision/step detail and the existing explainer are retained.
- A deterministic adapter calls exactly the playground's issue, inspect, negative-test, redeem, tools/list and tools/call operations. No model is used and unknown free text follows the ordinary account-data flow.
- Evidence is derived only from engine responses and redacted decoded claims. No fabricated approvals, tokens, calls or checks. Unreached steps are `skip`; skipped negative tests are `HOLD`; OAuth refusals are `DENY`; failed MCP calls, HTTP 5xx responses and preflight transport failures are `ERROR`, never authorization refusals. `PERMIT` requires every actual continuation step to complete.
- Real chooses the existing `pf-as` mode and runs its existing preflight/sign-in gates before issuing a token. Every Real assertion is stub-tested; no tenant-backed test is permitted.

## Acceptance and verification

1. Kits are copied byte for byte from their identified canonical sources, never edited, and each managed file has a verified pin.
2. Full web/server/resource/MCP/script tests, build, doctor, forbidden/security/pin/UI checks pass, or a precisely identified pre-existing/blocking gate is reported.
3. An isolated Mock-only container proves health/info and browser behavior without switching modes, reading a settings file or contacting a tenant. No running app is restarted.
4. Browser evidence covers 1600 and 375px, light and dark, the blocked Console, the linked Details page, long input, success, refusal, step details and all five evidence views. Verify no console errors or off-origin calls and preserve every retained navigation/control.
5. The specification, `docs/FINAL-UI-CONVERSION.md`, draft PR body and both tracker rows reflect the kit blocker and actual verification. An independent reviewer receives the exact pushed diff. The PR remains draft and unmerged.

### Verification on this branch — 2026-12-08

- Fresh uninterrupted Node `v26.8.2` full-suite rerun on the third repair: **3,200 passed** (web 1,919, hop-detail 31, server 986, resource-AS 76, MCP 24, scripts 164), exit 0. Air offload was unavailable (`No route to host`), so the permitted local fallback was used. The whole server workspace separately passed **46 files / 986 tests**; the immediately preceding load-affected run with three timing failures is not counted as passing evidence. Focused final regressions include **85/85** Agent/playground tests and **45/45** refusal adapter tests. New red-green regressions cover every sequential negative generation, negative-redemption arbitrary 4xx/429/missing/non-JSON/5xx responses, contradictory adapter `pass:true` inputs, actual nested resource-AS OAuth status/payload, missing/arbitrary issuer OAuth-error payloads (including malformed 200) and run-bound inspection. No live Real or tenant verification was performed. An earlier shared-session mutation experiment predates and does not claim mutation coverage of the final process-local registry.
- Production build: **640 modules, 7.97s**; doctor **4/4**; local forbidden-string host/UUID scan **577 files, no findings** (the local configured-string list is unavailable and remains an exact-head CI check); canonical stylesheet and all **nine** pin-history checks pass. Fresh gitleaks scanned **525 commits**, no leaks.
- Isolated corrected-candidate browser proof: **21 checks passed** with the unmodified production Mock UI and engine, including mobile-sheet Reset. StoryPanel, presenter/talk track, fill-then-Send, success/refusal/reset, step collapse/reopen at desktop and mobile, five evidence views, compact navigation and light/dark 1600/375px were exercised. No JavaScript failures, failed requests or off-origin calls; only the expected signed-out `/api/me` 401s. A separate browser-only delayed-adapter harness passed **4 cancellation checks**: the actual mobile Reset aborted the production `AbortSignal`, called `/restart`, cleared the turn/composer/evidence and produced no JavaScript error. The latter is not an end-to-end upstream/OAuth test. A fully intercepted REAL browser gate passed **7 checks**: the actual 422/upstream-400 response is DENY with redacted `invalid_scope` evidence and a skipped tool, while negative-test `pass:true` HTTP 429 `rate_limited` remains ERROR with no DENY or tool dispatch; no tenant/off-origin request occurred, and refusal/rate-limit screenshots were inspected. The isolated third-repair Docker image built **640 modules in 11.63s**.
- UI-pattern report: **11 pages**, zero enforced failures, with retained/shared-kit advisory drift. The current correctly lab-scoped agent-standard run is **24–28 FAIL** (mostly pre-existing pinned kits older than today's canonical history; `28.extra` is the retained VerifyMark/Admin `<span>`); **29 NOTE**. The lab is advisory in this run, so the checker exits 0. An earlier record of criteria 24–27 passing used the then-current checker/history and is not the current result.
- Open blockers/results are precise in `docs/FINAL-UI-CONVERSION.md`: shared `ConsoleViews` is absent; Motion root-workspace checks FAIL; CSS has three failing rule groups/seven finding lines in pinned kits; token decode has one vendored advisory; Story/legacy UI remains partly converted; exact-pushed-diff independent review and owner acceptance are outstanding.
- No live Real, tenant-backed verification, deployment or existing-app restart occurred. The Console's required auto-submit, same-run Details switch, API/Activity/token UI and other shared-kit behaviors are **not implemented or verified** by the blocked placeholder.

## Unhappy paths

- Empty or unknown prompt: local validation or the documented account fallback, never a model fallback.
- Engine refusal/error/skip/redaction: actual reason and safe details; dependent checks skip; tokens/secrets stay masked.
- No configured Real, failed sign-in or preflight: existing gates and their reasons remain authoritative; no silent Mock substitution.
- Missing shared `ConsoleViews`: keep `/` explicitly blocked and do not invent the missing UI.
- Missing or malformed engine payload: no success is claimed; incomplete outcomes are `HOLD` or `ERROR` as appropriate.

## Out of scope

Tenant calls, live Real verification, new models/playground modes, changing secondary pages, editing vendored kit or `ConsoleViews` here, merging, releasing, changing proxy routes, creating credentials, or restarting/deploying the existing lab.
