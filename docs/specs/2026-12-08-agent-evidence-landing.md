# ID-JAG opens on Agent + Evidence

**Date / owner:** 2026-12-08 / curtismu7  
**Audience:** colleagues exploring token exchange with or without tenant credentials.  
**Scope:** `feat/agent-evidence`, based on `origin/main` `415f642`; one reviewed, unmerged PR.

## What and why

Make **Agent + Evidence** the landing tab and keep every existing destination and playground
control. The standard two-column page turns one prompt into an actual ID-JAG playground run,
then exposes only that run's requests, token claims, decisions and failures. No model, invented
success or tenant discovery is added.

## User experience

- The compact introduction names the lab and shows the current mode; `AgentColumn` is left and
  `EvidenceColumn` right at desktop width, stacking at phone width.
- One accessible **All prompts** `<select>` offers the existing bearer, mTLS, PoP, missing/sub
  claims and federation prompt catalogue, grouped meaningfully. There are no starter chips.
  Choosing a prompt fills the controlled composer without sending it; **Send** runs it.
  Free text stays supported. Every wait uses the vendored dancing Ping mark.
- The evidence views remain **Sequence**, **Movie reel**, **Topology**, **Tokens**, **Flow**,
  in that order, with the existing step-details interaction and the explainer below the columns.
- A shared `AgentRunLayout` supplies the chat and evidence fold/dock adaptations. Existing
  Playground, Diagram, Inspect, Learn, Guides, Story, presenter mode and theme controls remain.

## Implementation contract

- Vendor the complete merged-main `agent-run`, `evidence`, `json`, `diagram-kit`, `hop-detail`,
  `mode`, `top-menu` and `floating-dialog` kits plus the current CSS/official Ping logo. Do not
  edit vendored sources; repin every managed file. Put lab styling in a new page/adapter layer.
- Add a deterministic `idJagAgentAdapter`: normalize and match prompt text to the existing
  scenario catalogue, call the existing ID-JAG playground engine/resource-authorization helper,
  and normalize its actual result into standard agent turns and five-view evidence. No network
  access occurs in tests; Live/Real sign-in and mode behavior still use the existing auth and
  mode-status UI, and non-Mock runs are never given a permissive bypass.
- Derive evidence strictly from observed run stages and decoded, redacted claims. A stage that
  did not run is `skipped`, never passed. Record request/response correlation where the engine
  supplies it. The backend is changed only if existing engine data cannot support this mapping.

## Acceptance criteria

1. Landing renders the standard page and all five views; an **All prompts** selection populates
   the composer and Send produces evidence from the corresponding actual Mock engine result.
2. Bearer, DPoP/mTLS/PoP and federation examples show their real hop/evidence differences;
   successful and failed exchanges never fabricate a token or approval.
3. Unknown free text follows the selected existing playground scenario deterministically, with
   no model call. Empty input is not sent; repeated Send while running cannot duplicate a run.
4. Live/Real preserves mandatory existing sign-in and authorization checks. Unavailable,
   unauthenticated, Ping Federate–only and Real-mock-refused combinations retain their reasons.
5. Existing tabs, playground variants, story/presenter navigation and talk-track button names
   continue to work. Responsive evidence and stateful pane controls meet standard criteria 21–28.
6. Full tests/build/doctor/forbidden checks and `check-agent-standard.mjs --enforce` pass,
   including criteria 24–28. Mock-only Docker health/info/browser flow and local RunObservability
   clean-mock `trace off` behavior pass. The already-blocked `e2e:provenance` work is reported,
   not enabled or silently claimed.
7. Inspected Playwright evidence covers 1600 and 375 px, light and dark, all five views, step
   detail, a success, a refusal and retained tabs. No overflow, overlap, unreachable control,
   console error or accessibility regression is present. Independent review approves the exact
   saved diff. The PR is ready, CI is green, and it is not merged.

## Unhappy paths

- Unknown or empty prompt: deterministic fallback or local validation; no model fallback.
- Engine refusal/error/redaction: show the actual reason and safe details; dependent checks are
  skipped and raw bearer material is never rendered.
- Mode change or lost/expired sign-in: existing status/refusal remains authoritative; no silent
  Mock substitution or outbound request from tests.
- Narrow/docked/folded panes, long prompts and missing CSS/branding: controls remain reachable,
  content wraps, and the standard local assets/loaded stylesheet are verified.
- Popup denied or unavailable evidence/diagram layout: retain the accessible inline experience.

## Out of scope

Tenant calls during verification, new model integration, new playground modes, redesigning
existing secondary tabs, merging/releasing/proxy changes, enabling blocked provenance e2e, and
unrelated lab, container, worktree or shared-checkout edits.
