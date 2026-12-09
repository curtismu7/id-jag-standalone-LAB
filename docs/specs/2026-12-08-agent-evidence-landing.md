# ID-JAG: Console first, Show details = Agent + Evidence

**Date / owner:** 2026-12-08 / curtismu7

**Scope:** `feat/agent-evidence`; Tier 2; one reviewed, unmerged PR.

**Status:** implemented; final exact-head review and CI pending. Shared `ConsoleViews`, including the supported external-header API and phone-sheet dismissal, is published on AI-DEMO-Standalone `main` at `a50e01ad9ef98af8a0b62e83e68bd1a193bebedd` through merged PR #1213. `8fcaee96` additionally supplies the canonical standalone-portable test/pin. The earlier blocked-page contract and unpublished-kit references are superseded. Production Mock proof is 21/21; fully intercepted Real proofs are separate from live tenant coverage, which remains absent. Current results and known checker findings are recorded in `docs/FINAL-UI-CONVERSION.md`.

## Goal

`/` opens the standard **Console**. **Show details** opens **Agent + Evidence** at `/details`, retaining the same conversation, draft and run. The existing playground, Story, presenter, talk-track, authentication, branding, Real gates and outcome semantics remain intact.

## Acceptance criteria

1. The lab vendors `agent-run/`, `evidence/` and `top-menu/` byte-for-byte from `a50e01ad`, plus only the canonical `ConsoleViews.test.jsx`/manifest portability repair from `8fcaee96`, with matching manifests and the shared `ping-identity.svg`. No vendored file is edited locally.
2. The two destinations use `ConsoleViews` with `externalHeader` and a stable `onViewChange`, its `AgentSlot` and one persistent `AgentRunLayout`; `/` and `/details` navigation keeps the same mounted `AgentColumn`, controlled composer and run, and synchronizes the pathname with `history.replaceState` without a custom route event. There is one visible `AppShell` header on every route. On the agent routes its existing lab controls precede the kit-emitted destinations in `shellBar.extra`; those emitted controls never feed back into `shellBar`. The existing Playground StoryPanel and global presenter/talk-track controls remain; full Agent-route Story conversion is not claimed (the existing shared walk assumes a first prompt on Console, whose control must stay off). No inert toggle is added. Other routes are unchanged.
3. Console supplies the five actual engine operations as presets. A preset publishes its controlled fill then immediately runs; typed input requires Send; busy submissions do nothing. Used prompts are highlighted.
4. The Console has its title, explanation, four lab-specific steps and collapsed **Understand the APIs** guide, using only documented `.example` hosts. Activity, Request/Response disclosures, shared `TokensView`/`RawToken`, resizing, collapse, and mobile layouts use the kit.
5. Agent + Evidence keeps its `AgentColumn`, `EvidenceColumn`, all five evidence views and Decision, current-mode REAL/MOCK badge and explanation. `nextConsoleStep` gates the existing reveal controller's Step action; no second reveal controller exists.
6. Start over uses the existing restart API and clears this run only after success. Playground modes and secondary pages are unchanged.
7. The deterministic adapter retains its prompt catalogue and engine sequence, with only Console label mapping outside it and a pre-flight refusal-message correction that surfaces the existing check's actual reason. Operational failures are ERROR, genuine OAuth refusals DENY, skips HOLD; PERMIT requires all continuations to succeed. Real uses existing pre-flight, issuer sign-in and authorization gates.

## Unhappy paths

- Empty/unknown prompt: local validation or the documented account fallback, never a model fallback.
- Duplicate preset/Send while busy: no additional run. Changing views during a run neither remounts nor re-invokes the engine.
- Engine refusal/error/skip/redaction: only returned evidence appears; later steps skip and credentials stay redacted.
- Failed Reset: keep the conversation and show the existing error; no success event.
- Missing or malformed Real configuration/sign-in/pre-flight: existing gates remain authoritative; no Mock substitution.
- Long/hostile input and phone widths: bounded composer and shared kit behavior; no lab-owned Console workaround.

## Known shared-kit limits, not concealed locally

- The merged `ConsoleViews` renders the real `TopologyView` only after hops exist; its empty-run text appears before the first run. A documentation-only branch adds a default diagram later. This lab will not fabricate hops or patch the vendored component to fake that pre-run behavior.
- The merged component names its panel **Active Tokens** while its internal heading is **Token chain**; both are the shared kit's wording.

## Verification plan

Focused failing-first host regressions; complete web/server/resource/MCP/script suite and production build; doctor, forbidden-string, pin, whitespace and secret checks. Build and boot an isolated Mock container, then exercise Console ↔ Details, presets, typed Send, Step, disclosures, five views, resizing and all outcomes in Chromium at desktop/phone sizes, inspecting screenshots. Also exercise fully intercepted Real responses without a tenant. Give an independent reviewer the exact pushed diff. Mark PR #54 ready only when mergeable, reviewed and green; never merge, deploy or restart an existing app.

## Out of scope

Tenant calls or live Real verification; new playground modes or models; unrelated secondary-page changes; editing vendored sources; merging; deployments; proxy routes; credentials; existing-app restarts.
