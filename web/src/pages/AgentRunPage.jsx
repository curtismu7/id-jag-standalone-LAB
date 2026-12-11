import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AgentColumn from "../agent-run/AgentColumn.jsx";
import EvidenceColumn from "../agent-run/EvidenceColumn.jsx";
import ConsoleViews, { consoleViewKey, nextConsoleStep } from "../agent-run/ConsoleViews.jsx";
import useRevealedHops from "../agent-run/useRevealedHops.js";
import { nowOf } from "../agent-run/nowLine.js";
import { useAppMode } from "../mode/ModeContext.jsx";
import { Json } from "../components/JsonPane.jsx";
import { diagramForConsole } from "../utils/consoleDiagram.js";
import { AGENT_PROMPTS, defaultAgentClient, runIdJagAgent } from "../utils/idJagAgentAdapter.js";
import "./AgentEvidencePage.css";

const consoleCategory = (prompt) => prompt.id === "account" ? "Exchange & resource access" : prompt.group;
const prompts = AGENT_PROMPTS.map((prompt) => ({ id: prompt.id, text: prompt.text, category: consoleCategory(prompt) }));
const agentInfo = { initials: "IJ", name: "ID-JAG agent", actingFor: "playground visitor" };
const picker = {
  label: "All prompts", fillInput: true,
  groups: ["Exchange & resource access", "Expected refusals"].map((label) => ({ label, items: AGENT_PROMPTS.filter((p) => p.group === label).map((p) => ({ id: p.id, text: p.text, testId: `prompt-${p.id}` })) })),
};
const intro = {
  title: "ID-JAG Agent Console",
  summary: "Ask the agent to exchange an ID-JAG and call an MCP tool, then inspect only the requests, checks and tokens returned by the playground.",
  steps: [
    { label: "You ask", text: "Choose a real account-data or refusal scenario, or type a request and press Send." },
    { label: "The agent exchanges", text: "The existing playground issues and inspects an ID-JAG. No model is used." },
    { label: "Authorization decides", text: "The resource authorization server redeems the assertion; the agent calls the MCP tool only when every continuation succeeds." },
    { label: "You inspect", text: "Open Activity or Show details for the actual requests, checks, redacted claims and skip or refusal reason." },
  ],
  apis: [
    { term: "ID-JAG issuance and inspection", description: "The sample issuer's documented endpoints are represented by the existing playground's issue and inspect operations.", example: "https://pingfederate.example.com/oauth/token" },
    { term: "RFC 8693 exchange", description: "The resource authorization server accepts the typed identity assertion as this client's delegated grant.", example: "https://mcp-as.example.com/token" },
    { term: "MCP tool call", description: "Only the resulting access token reaches the sample MCP server; the ID-JAG never becomes a resource bearer token.", example: "https://mcp.example.com/mcp" },
  ],
};

export default function AgentRunPage({ onViewChange }) {
  const mode = useAppMode();
  const liveMode = mode?.mode === "live";
  const [turns, setTurns] = useState([]);
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");
  const generation = useRef(0);
  const nextKey = useRef(0);
  const history = useRef([]);
  const pickerRef = useRef(null);
  const runController = useRef(null);
  const starting = useRef(false);

  const ask = useCallback(async (text) => {
    const prompt = String(text || "").trim();
    if (!prompt || busy || starting.current) return;
    starting.current = true;
    const ticket = ++generation.current;
    const key = ++nextKey.current;
    runController.current?.abort();
    const controller = new AbortController();
    runController.current = controller;
    history.current = [...history.current.filter((v) => v !== prompt), prompt].slice(-20);
    setBusy(true); setSelected(null); setRun(null);
    setTurns((old) => [...old, { id: `turn-${key}`, key, you: prompt, working: true }]);
    try {
      const result = await runIdJagAgent(prompt, { client: defaultAgentClient(liveMode), live: liveMode, signal: controller.signal });
      if (ticket !== generation.current) return;
      setRun({ ...result, key, animate: true });
      setTurns((old) => old.map((turn) => turn.key === key ? { ...turn, working: false, text: result.reply, outcome: result.outcome, steps: result.hops } : turn));
    } catch (error) {
      // runIdJagAgent turns ordinary step errors into evidence. This protects the page from an adapter or setup error.
      if (ticket !== generation.current) return;
      setTurns((old) => old.map((turn) => turn.key === key ? { ...turn, working: false, outcome: "ERROR", text: `The playground could not start this run: ${error.message}` } : turn));
    } finally {
      starting.current = false;
      if (ticket === generation.current) setBusy(false);
    }
  }, [busy, liveMode]);

  const startOver = useCallback(() => {
    generation.current += 1;
    starting.current = false;
    runController.current?.abort();
    runController.current = null;
    history.current = [];
    setBusy(false); setTurns([]); setRun(null); setSelected(null); setDraft("");
  }, []);
  useEffect(() => {
    window.addEventListener("lab:top-menu-reset", startOver);
    return () => window.removeEventListener("lab:top-menu-reset", startOver);
  }, [startOver]);
  const syncView = useCallback((view) => {
    const path = view === "details" ? "/details" : "/";
    const url = new URL(window.location.href);
    url.pathname = path;
    // main.jsx uses the kit's direct-Details initializer. It is no longer needed on the return trip.
    if (path === "/") url.searchParams.delete("details");
    if (window.location.href !== url.href) window.history.replaceState(null, "", url);
  }, []);
  const handleViewChange = useCallback((view, extra) => {
    syncView(view);
    onViewChange?.(view, extra);
  }, [onViewChange, syncView]);
  const revealed = useRevealedHops({ hops: run?.hops || [], runKey: run?.key || "", animate: run?.animate !== false });
  const fullRun = run && turns.find((turn) => turn.key === run.key && !turn.working);
  const step = {
    disabled: !nextConsoleStep({ hops: run?.hops || [], live: revealed }),
    onStep: revealed.stepForward,
    title: "Reveal one entry from the current run; sends nothing",
  };
  const composer = { kind: "chat", value: draft, onChange: setDraft, onSubmit: () => ask(draft), running: busy || mode?.status !== "ready", pickerRef, history: history.current, placeholder: "Ask for account data or try a refusal", maxLength: 500, step };
  const agent = <AgentColumn
    agent={agentInfo}
    status={busy ? "working" : "ready"}
    now={nowOf(revealed)} live={revealed}
    starter={{ title: "Try the ID-JAG playground as an agent run", greeting: false, blurb: "Choose a preset to fill and run it, or type a request and press Send. The same deterministic engine powers the Playground; no model is used." }}
    turns={turns} scrollKey={turns.length} picker={picker} composer={composer}
  />;
  const evidence = <EvidenceColumn
    hops={run?.hops || []} shown={revealed.shown} started={Boolean(run)} selected={selected} onSelect={setSelected} onCloseDetail={() => setSelected(null)}
    working={busy || revealed.playing} decision={run && !busy ? run.decision : null} JsonView={Json} onReplay={revealed.replay} onSkip={revealed.playing ? revealed.skip : undefined}
    flowControls={revealed} saveTurns={fullRun ? [fullRun] : []} runKey={run?.key || ""} starterCast={["browser", "agent", "idp", "mcp-as", "mcp"]} real={liveMode}
  />;
  const consoleGraph = useMemo(() => diagramForConsole(run?.hops, liveMode), [run?.hops, liveMode]);
  return <ConsoleViews
    labId="id-jag"
    graph={consoleGraph}
    prompts={prompts} usedPrompts={history.current} busy={busy}
    onFill={setDraft} onAsk={ask} agent={agent} externalHeader={Boolean(onViewChange)} onViewChange={handleViewChange}
    run={{ hops: run?.hops || [], shown: revealed.shown, live: revealed, selected, onSelect: setSelected, runKey: run?.key || "", JsonView: Json, mode: liveMode ? "real" : "mock" }}
    layoutProps={{ labId: "id-jag", onStartOver: startOver, evidence }}
    details={(slot) => <main className="agent-evidence-page" aria-label="Agent and Evidence">
      <div className="agent-evidence-intro">
        <div><p className="kicker">Identity Assertion Authorization Grant</p><h1>Follow an ID-JAG from exchange to tool call</h1><p>Ask the agent to use the existing playground, then inspect the exact requests, claims, checks and refusals it returns.</p></div>
      </div>
      {slot}
      <section className="agent-evidence-explain card" aria-labelledby="agent-evidence-why">
        <p className="kicker">What this proves</p><h2 id="agent-evidence-why">One assertion crosses a trust boundary. It is not a bearer token for every service.</h2>
        <p>The browser asks the playground back end for an ID-JAG, inspects its returned claims and checks, then redeems it at the resource authorization server. Only the resulting access token goes to the MCP sample server. Every entry above comes from that engine run; a refusal stops the calls and unreached steps are marked <b>skipped</b>.</p>
        <p>In Mock, deterministic sample services return labelled mock artifacts entirely offline. Live keeps the same pre-flight, issuer sign-in, token custody and authorization gates as the full <a href="/playground">Playground</a>. The original step-by-step controls, diagrams, inspector and guides remain available.</p>
      </section>
    </main>}
    intro={intro}
  />;
}
