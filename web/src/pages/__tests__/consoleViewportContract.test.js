// Regression: at 1600 x 800 the lab-owned short-desktop intro spacing leaves the composer's Send visible.
// Its eight-pixel reduction does not change fonts, the diagram canvas, or small-screen rules.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/pages/AgentEvidencePage.css", "utf8");

describe("Console short-desktop spacing", () => {
  it("saves eight pixels above the diagram without shrinking controls or changing phone rules", () => {
    const media = css.match(/@media \(min-width: 1550px\) and \(max-height: 900px\) \{([^}]+)\}/);
    expect(media).not.toBeNull();
    const rule = media[1];
    expect(media[0]).toContain(".console-view > .console-intro");
    expect(rule).toContain("margin-bottom: 0");
    expect(rule).not.toMatch(/font-size|diagram|composer|@media \(max-width/);
  });

  it("reserves only the visible desktop summary, without changing phone placement", () => {
    const rule = css.match(/@media \(min-width: 601px\) \{([^}]+)\}/);
    expect(rule).not.toBeNull();
    expect(rule[0]).toContain(".console-view .console-flow-legend:not([open]) { width: fit-content; }");
    expect(css).not.toMatch(/console-flow-legend[^{]*\{[^}]*font-size/);
    expect(css.match(/console-flow-legend/g)).toHaveLength(1);
  });
});
