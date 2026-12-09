import { diagramForConsole } from "./consoleDiagram.js";

describe("diagramForConsole", () => {
  it("shows every actor and route with nothing lit before a run", () => {
    const g = diagramForConsole([], false);
    expect(g.nodes.map((n) => n.id).sort()).toEqual(["agent", "bff", "idp", "mcp", "mcp-as"]);
    expect(g.edges).toHaveLength(5);
    for (const e of g.edges) { expect(e.hop).toBeUndefined(); expect(e.label).toBeUndefined(); }
  });

  it("returns the same neutral map for an empty or all-skipped run", () => {
    const skipped = [{ n: 1, from: "bff", to: "idp", verdict: "skip", title: "Exchange" }];
    expect(diagramForConsole(skipped)).toEqual(diagramForConsole([]));
  });

  it("names the issuer by mode", () => {
    expect(diagramForConsole([], false).nodes.find((n) => n.id === "idp").label).toBe("Mock issuer");
    expect(diagramForConsole([], true).nodes.find((n) => n.id === "idp").label).toBe("PingFederate (issuer)");
  });

  it("draws only what a run reported, including a refusal before any exchange", () => {
    const hops = [{ n: 1, from: "agent", to: "idp", verdict: "deny", title: "Pre-flight" }];
    const g = diagramForConsole(hops, true);
    expect(g.nodes.map((n) => n.id)).toEqual(["agent", "idp"]);
    expect(g.edges).toEqual([expect.objectContaining({ id: "h1", source: "agent", target: "idp", label: "1. Pre-flight", hop: hops[0] })]);
  });

  it("skips a self-route and invents no edge for it", () => {
    const g = diagramForConsole([{ n: 1, from: "bff", to: "bff", verdict: "ok", title: "x" }, { n: 2, from: "bff", to: "idp", verdict: "ok", title: "Exchange" }]);
    expect(g.edges.map((e) => e.id)).toEqual(["h2"]);
  });
});
