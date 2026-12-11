import { diagramForConsole } from "./consoleDiagram.js";

const actors = ["agent", "bff", "idp", "mcp-as", "mcp"];

describe("diagramForConsole", () => {
  it("shows five large, full-width actors in one short row before a run, with nothing lit", () => {
    const g = diagramForConsole([], false);
    expect(g.nodes.map((n) => n.id)).toEqual(actors);
    expect(g.nodes.map(({ x, y }) => ({ x, y }))).toEqual(actors.map((_, i) => ({ x: i * 240, y: 110 })));
    expect(g.nodes.find((n) => n.id === "agent").sub).toBe("Starts the request");
    expect(g.edges).toEqual([]);
  });

  it("uses fixed shallow request corridors that preserve the short desktop row", () => {
    const run = [1, 2, 3, 4, 5, 6].map((n) => ({ n, from: ["bff", "bff", "bff", "mcp-as", "mcp", "mcp"][n - 1], to: ["idp", "mcp-as", "mcp-as", "mcp", "mcp-as", "agent"][n - 1], verdict: "ok", title: `Hop ${n}` }));
    const first = diagramForConsole(run.slice(0, 1));
    const all = diagramForConsole(run);
    expect(first.nodes).toEqual(all.nodes);
    expect(first.edges.map(({ hop, label, ...edge }) => edge)).toEqual(all.edges.map(({ hop, label, ...edge }) => edge));
    expect(first.edges.filter((e) => !e.hop)).toHaveLength(6);
    expect(all.edges.filter((e) => !e.hop)).toHaveLength(1);
    expect(all.edges.find((e) => !e.hop).id).toBe("route:agent>bff");
    expect(all.edges.filter((e) => e.hop).map((edge) => edge.hop).sort((a, b) => a.n - b.n)).toEqual(run);
    for (const edge of all.edges) {
      if (edge.id !== "h3") expect(edge.sag ?? 0).toBeLessThanOrEqual(64);
      expect(edge.y).toBeUndefined();
    }
    expect(all.edges.find((e) => e.id === "route:bff>mcp-as").sag).toBe(28);
    expect(all.edges.find((e) => e.id === "route:mcp>mcp-as").sag).toBe(40);
    expect(all.edges.find((e) => e.id === "route:mcp>mcp-as").sourceHandle).toBe("s-r");
    expect(all.edges.find((e) => e.id === "route:mcp>agent").sag).toBe(40);
    expect(all.edges.find((e) => e.id === "route:bff>mcp-as:lower")).toEqual(expect.objectContaining({ sag: 28, sourceHandle: "s-b", targetHandle: "t-b", hop: run[2] }));
  });

  it("keeps the same actors and positions throughout a run", () => {
    const hops = [{ n: 1, from: "bff", to: "idp", verdict: "ok", title: "Exchange" }];
    const g = diagramForConsole(hops);
    expect(g.nodes).toEqual(diagramForConsole([]).nodes);
    expect(g.edges.find((e) => e.hop)).toEqual(expect.objectContaining({ id: "route:bff>idp", source: "bff", target: "idp", label: "1. Exchange", hop: hops[0] }));
  });

  it("retains unrevealed participant routes as neutral geometry, not as evidence", () => {
    const g = diagramForConsole([{ n: 1, from: "bff", to: "idp", verdict: "ok", title: "Exchange" }]);
    const returned = g.edges.find((e) => e.hop);
    expect(returned.id).toBe("route:bff>idp");
    expect(returned.label).toBe("1. Exchange");
    for (const edge of g.edges) {
      if (!edge.hop) expect(edge.label).toBeUndefined();
      else expect(edge.hop).toBe(returned.hop);
    }
  });

  it("returns the same neutral map for an empty or all-skipped run, including after Reset", () => {
    const skipped = [{ n: 1, from: "bff", to: "idp", verdict: "skip", title: "Exchange" }];
    expect(diagramForConsole(skipped)).toEqual(diagramForConsole([]));
  });

  it("names the issuer by mode without changing its geometry", () => {
    const mock = diagramForConsole([], false);
    const real = diagramForConsole([], true);
    expect(mock.nodes.find((n) => n.id === "idp").label).toBe("Mock issuer");
    expect(real.nodes.find((n) => n.id === "idp").label).toBe("PingFederate (issuer)");
    expect(real.nodes.map(({ x, y }) => ({ x, y }))).toEqual(mock.nodes.map(({ x, y }) => ({ x, y })));
  });

  it("keeps every actor when a refusal happens before any exchange", () => {
    const hops = [{ n: 1, from: "agent", to: "idp", verdict: "deny", title: "Pre-flight" }];
    const g = diagramForConsole(hops, true);
    expect(g.nodes.map((n) => n.id)).toEqual(actors);
    expect(g.edges.at(-1)).toEqual(expect.objectContaining({ id: "h1", source: "agent", target: "idp", label: "1. Pre-flight", hop: hops[0] }));
  });

  it("skips a self-route and invents no edge for it", () => {
    const g = diagramForConsole([{ n: 1, from: "bff", to: "bff", verdict: "ok", title: "x" }, { n: 2, from: "bff", to: "idp", verdict: "ok", title: "Exchange" }]);
    expect(g.edges.filter((e) => e.hop).map((e) => e.id)).toEqual(["route:bff>idp"]);
    expect(g.edges.some((e) => e.source === e.target)).toBe(false);
  });
});
