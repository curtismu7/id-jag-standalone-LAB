// The Console's request-flow diagram. Before a run it shows the lab's own actors and the routes the run can take (nothing
// lit, no captions, no verdicts); once a run reports hops it reveals exactly those hops, drawn from what the run returned.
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

const ACTORS = ["agent", "bff", "idp", "mcp-as", "mcp"];
const ROLES = {
  agent: "Starts the request",
  bff: "ID-JAG custody",
  idp: "ID-JAG issuance",
  "mcp-as": "Exchange & decision",
  mcp: "Account data",
};
const PITCH = 240;
// A supplied desktop row uses the kit's 190px cards at its normal 240px pitch. The kit still
// supplies compact/phone positions and fitting; these coordinates never imply that a hop ran.
// Reserve shallow corridors above and below this one-row graph. Its coordinates
// and route geometry stay fixed as hops reveal, within the shared 240px canvas.
const POSITION = Object.fromEntries(ACTORS.map((id, i) => [id, { x: i * PITCH, y: 110 }]));
const CORRIDOR = {
  "bff>idp": { sourceHandle: "s-b", targetHandle: "t-b", sag: 28 },
  "bff>mcp-as": { sourceHandle: "s-t", targetHandle: "t-t", sag: 28 },
  // A later request to the resource authorization server gets its own lower route.
  "bff>mcp-as:lower": { sourceHandle: "s-b", targetHandle: "t-b", sag: 28 },
  "agent>bff": { sourceHandle: "s-t", targetHandle: "t-t", sag: 44 },
  "mcp-as>mcp": { sourceHandle: "s-b", targetHandle: "t-b", sag: 24 },
  "mcp>mcp-as": { sourceHandle: "s-r", targetHandle: "t-r", sag: 40 },
  "mcp>agent": { sourceHandle: "s-l", targetHandle: "t-l", sag: 40 },
};
const ROUTE = new Set(Object.keys(CORRIDOR));

const nodeOf = (id, live) => ({ id, label: labelFor(id, live), sub: ROLES[id], group: GROUP[id] || "neutral", ...POSITION[id] });
const edgeOf = (route, extra = {}) => {
  const [source, target] = route.split(":")[0].split(">");
  return { source, target, ...CORRIDOR[route], ...extra };
};

/** graph for ConsoleViews: the default map with no hops, else the actors and edges the run reported. */
export function diagramForConsole(hops = [], live = false) {
  const returned = (hops || []).filter((hop) => hop && hop.from !== hop.to && hop.verdict !== "skip");
  if (!returned.length) return { nodes: ACTORS.map((id) => nodeOf(id, live)), edges: [] };
  const ids = [...ACTORS];
  for (const hop of returned) for (const id of [hop.from, hop.to]) if (id && !ids.includes(id)) ids.push(id);
  // Keep expected participant-to-participant routes unlit until their own hop is revealed.
  // A run-specific exchange or refusal always keeps the route and record its engine returned.
  const assigned = new Set();
  const edges = [...ROUTE].map((route) => {
    const actorRoute = route.split(":")[0];
    const hop = returned.find((entry) => !assigned.has(entry) && `${entry.from}>${entry.to}` === actorRoute);
    if (hop) assigned.add(hop);
    return edgeOf(route, { id: `route:${route}`, ...(hop ? { label: `${hop.n}. ${hop.title}`, hop } : {}) });
  });
  return {
    nodes: ids.map((id) => nodeOf(id, live)),
    // Reuse a known route's id when its real hop arrives; parallel or unexpected
    // run routes keep the hop id and let the kit join them without a replacement.
    edges: [...edges, ...returned.filter((hop) => !assigned.has(hop)).map((hop) => edgeOf(`${hop.from}>${hop.to}`, { id: `h${hop.n}`, label: `${hop.n}. ${hop.title}`, hop }))],
  };
}
