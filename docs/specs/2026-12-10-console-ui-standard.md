# ID-JAG Console UI-standard fix spec

**Status:** canonical `3f215b15` agent-run re-vendor and four-case current-image browser matrix implemented locally; independent exact-patch review and exact-head CI pending. Complete final isolated local suite **3,470 PASS / 1 optional canonical SKIP**, 659-module production build and ten pin-history checks PASS. The lab-owned `greeting: false` integration retains the ID-JAG starter title with a failing-first regression; no canonical byte was edited for it. Scoped current-canonical agent-standard is **24 FAIL / 25–29 PASS**: it requires an out-of-scope current `shared/story` re-vendor because `web/src/story/autoHost.js` differs. Post-run actor sizing and route reveal pass the remeasure; post-run Send visibility and criterion 8 column fill fail in all four cases. Initial/Reset Send visibility passes at 1000px (bottom 873.17px) and misses the 800px viewport by 65.17px in both themes (bottom 865.17px). Old review/CI and visual measurements do not apply to this refreshed head. See `../FINAL-UI-CONVERSION.md` for the measured evidence and remaining failures.

## Goal

Bring the existing Console and Details experience onto the current merged UI standard. Give a presenter a compact diagram across the full width and immediately usable prompt controls, while preserving the lab's engine and workflows.

## Acceptance criteria

1. The request-flow diagram precedes the Console, spans its panel, and is never side by side with chat. Five initial actors are readable, use the available width, and appear at first load.
2. The lead remains directly under the title and above all four steps. The initial diagram uses the shared auto-fitted desktop canvas (226px for this five-actor graph at the measured desktop layout) and stays resizable between 120px and 720px.
3. At 1600x1000 and a laptop-height desktop viewport, in light and dark, the prompt and Send are fully visible on first load and after Reset.
4. Revealed hops light the diagram progressively. Reset clears the run and restores all initial actors and the diagram without losing the required controls.
5. Show details preserves draft, turns, selected evidence and the same mounted agent. The playground, its workbench and other routes retain their behavior.
6. Mock runs work offline. Real wiring and payloads are unchanged and tested only with fully stubbed upstreams; no tenant or gateway is contacted.
7. `check-agent-standard.mjs --enforce` passes criteria 24-28; enforced UI-pattern checks, full tests and build pass. An independent reviewer examines the exact diff.
8. At 1600x1000, with no saved panel heights, all four Console columns reach the viewport bottom minus the shared 44px page padding. The current merged shared `agent-run` owns this sizing; the lab adds no CSS replacement.

## Unhappy paths

- A refused run keeps its returned refusal and skipped unreachable evidence; no invented token or route appears.
- An interrupted live run retains the existing failure handling; API and upstream payloads are not changed.
- Console height choices remain resizable and a saved choice survives reload.
- Missing shared Story or Console kit files fail the pin check rather than silently working from outdated copies.

## Out of scope

Phone-layout work, redesigning other pages, the run engine or Real integration, AI-DEMO-Standalone PR #1235, merging, submodule pinning and deployment.
