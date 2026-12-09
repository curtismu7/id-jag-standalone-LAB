// The Console's request-flow diagram. Before a run it shows the lab's own actors and the routes the run can take (nothing
// lit, no captions, no verdicts); once a run reports hops it shows exactly those hops, drawn from what the run returned.
// Labels name the issuer by mode: the in-app mock, or the PingFederate the lab is pointed at.

const GROUP = { agent: "agent", bff: "api", idp: "idp", "mcp-as": "gateway", mcp: "api", browser: "neutral" };
const labelFor = (id, live) => ({
  agent: "Agent",
  bff: "This app (BFF)",
  idp: live ? "PingFederate (issuer)" : "Mock issuer",
  "mcp-as": live ? "Resource authorization server" : "Mock authorization server",
  mcp: "MCP tool",
  browser: "Browser",
}[id] || String(id));

// The routes a successful account run takes, in order. Only used while no hop has been reported.
const DEFAULT_ROUTE = [["bff", "idp"], ["bff", "mcp-as"], ["mcp-as", "mcp"], ["bff", "mcp"], ["mcp", "agent"]];

const nodeOf = (id, live) => ({ id, label: labelFor(id, live), group: GROUP[id] || "neutral" });

/** graph for ConsoleViews: the default map with no hops, else the actors and edges the run reported. */
export function diagramForConsole(hops = [], live = false) {
  const returned = (hops || []).filter((hop) => hop && hop.from !== hop.to && hop.verdict !== "skip");
  if (!returned.length) {
    const ids = [...new Set(DEFAULT_ROUTE.flat())];
    return {
      nodes: ids.map((id) => nodeOf(id, live)),
      edges: DEFAULT_ROUTE.map(([source, target], i) => ({ id: `d${i + 1}`, source, target })),
    };
  }
  const ids = [];
  for (const hop of returned) for (const id of [hop.from, hop.to]) if (id && !ids.includes(id)) ids.push(id);
  return {
    nodes: ids.map((id) => nodeOf(id, live)),
    edges: returned.map((hop) => ({ id: `h${hop.n}`, source: hop.from, target: hop.to, label: `${hop.n}. ${hop.title}`, hop })),
  };
}
