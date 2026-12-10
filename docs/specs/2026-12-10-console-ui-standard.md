# ID-JAG Console UI-standard fix spec

**Status:** implemented locally with measured visual exceptions; independent exact-diff review PASS with no P0–P3 findings; exact-head CI pending publication. Complete suite **3,405 PASS / 1 SKIP**, 647-module production build, ten pin-history checks and criteria 24–29 PASS. Production-Mock desktop/phone and isolated Compose flows pass. Criterion 8 remains unmet; post-run route fitting, route reveal and some composer visibility remain shared-kit defects. See `../FINAL-UI-CONVERSION.md` for the measured evidence and screenshots.

## Goal

Bring the existing Console and Details experience onto the current merged UI standard. Give a presenter a compact diagram across the full width and immediately usable prompt controls, while preserving the lab's engine and workflows.

## Acceptance criteria

1. The request-flow diagram precedes the Console, spans its panel, and is never side by side with chat. Five initial actors are readable, use the available width, and appear at first load.
2. The lead remains directly under the title and above all four steps. The initial diagram uses the shared 240px desktop canvas and stays resizable.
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
