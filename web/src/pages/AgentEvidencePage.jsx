import { useCallback, useRef, useState } from "react";
import AgentRunLayout from "../agent-run/AgentRunLayout";
import AgentColumn from "../agent-run/AgentColumn";
import EvidenceColumn from "../agent-run/EvidenceColumn";
import useRevealedHops from "../agent-run/useRevealedHops";
import { nowOf } from "../agent-run/nowLine";
import { useAppMode } from "../mode/ModeContext";
import { Json } from "../components/JsonPane";
import { AGENT_PROMPTS, defaultAgentClient, runIdJagAgent } from "../utils/idJagAgentAdapter";
import "./AgentEvidencePage.css";

export default function AgentEvidencePage() {
  const mode = useAppMode();
  const live = mode?.mode === "live";
  const [turns, setTurns] = useState([]);
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null);
  const generation = useRef(0);
  const nextKey = useRef(0);
  const history = useRef([]);
  const pickerRef = useRef(null);
  const runController = useRef(null);

  const ask = useCallback(async (text) => {
    const prompt = String(text || "").trim();
    if (!prompt || busy) return;
    const ticket = ++generation.current;
    const key = ++nextKey.current;
    runController.current?.abort();
    const controller = new AbortController();
    runController.current = controller;
    history.current = [...history.current.filter((v) => v !== prompt), prompt].slice(-20);
    setBusy(true); setSelected(null); setRun(null);
    setTurns((old) => [...old, { id: `turn-${key}`, key, you: prompt, working: true }]);
    try {
      const result = await runIdJagAgent(prompt, { client: defaultAgentClient(live), live, signal: controller.signal });
      if (ticket !== generation.current) return;
      setRun({ ...result, key, animate: true });
      setTurns((old) => old.map((turn) => turn.key === key ? { ...turn, working: false, text: result.reply, outcome: result.outcome, steps: result.hops } : turn));
    } catch (error) {
      // runIdJagAgent turns ordinary step errors into evidence. This protects the page from an adapter or setup error.
      if (ticket !== generation.current) return;
      setTurns((old) => old.map((turn) => turn.key === key ? { ...turn, working: false, outcome: "ERROR", text: `The playground could not start this run: ${error.message}` } : turn));
    } finally { if (ticket === generation.current) setBusy(false); }
  }, [busy, live]);

  const startOver = useCallback(() => {
    generation.current += 1;
    runController.current?.abort();
    runController.current = null;
    history.current = [];
    setBusy(false); setTurns([]); setRun(null); setSelected(null);
  }, []);
  const revealed = useRevealedHops({ hops: run?.hops || [], runKey: run?.key || "", animate: run?.animate !== false });
  const fullRun = run && turns.find((turn) => turn.key === run.key && !turn.working);
  const picker = {
    label: "All prompts", fillInput: true,
    groups: ["Exchange and resource access", "Expected refusals"].map((label) => ({ label, items: AGENT_PROMPTS.filter((p) => p.group === label).map((p) => ({ id: p.id, text: p.text, testId: `prompt-${p.id}` })) })),
  };
  return (
    <main className="agent-evidence-page">
      <div className="agent-evidence-intro">
        <div><p className="kicker">Identity Assertion Authorization Grant</p><h1>Follow an ID-JAG from exchange to tool call</h1><p>Ask the agent to use the existing playground, then inspect the exact requests, claims, checks and refusals it returns.</p></div>
        <span className="agent-evidence-mode" data-testid="agent-mode">{live ? "REAL" : "MOCK"}</span>
      </div>
      <AgentRunLayout
        labId="id-jag"
        onStartOver={startOver}
        agent={<AgentColumn
          agent={{ initials: "IJ", name: "ID-JAG agent", actingFor: "playground visitor" }}
          status={busy ? "working" : "ready"}
          now={nowOf(revealed)}
          starter={{ title: "Try the ID-JAG playground as an agent run", blurb: "Choose a prompt to fill the composer, then Send it. The same deterministic engine powers the Playground tab; no model is used." }}
          turns={turns} scrollKey={turns.length} picker={picker}
          composer={{ kind: "chat", onSubmit: ask, running: busy || mode?.status !== "ready", pickerRef, history: history.current, placeholder: "Ask for account data or try a refusal", maxLength: 500 }}
        />}
        evidence={<EvidenceColumn
          hops={run?.hops || []} shown={revealed.shown} started={Boolean(run)} selected={selected} onSelect={setSelected} onCloseDetail={() => setSelected(null)}
          working={busy || revealed.playing} decision={run && !busy ? run.decision : null} JsonView={Json} onReplay={revealed.replay} onSkip={revealed.playing ? revealed.skip : undefined}
          saveTurns={fullRun ? [fullRun] : []} runKey={run?.key || ""} starterCast={["browser", "agent", "idp", "mcp-as", "mcp"]} real={live}
        />}
      />
      <section className="agent-evidence-explain card" aria-labelledby="agent-evidence-why">
        <p className="kicker">What this proves</p><h2 id="agent-evidence-why">One assertion crosses a trust boundary. It is not a bearer token for every service.</h2>
        <p>The browser asks the playground back end for an ID-JAG, inspects its returned claims and checks, then redeems it at the resource authorization server. Only the resulting access token goes to the MCP sample server. Every entry above comes from that engine run; a refusal stops the calls and unreached steps are marked <b>skipped</b>.</p>
        <p>In Mock, deterministic sample services return labelled mock artifacts entirely offline. Live keeps the same pre-flight, issuer sign-in, token custody and authorization gates as the full <a href="/playground">Playground</a>. The original step-by-step controls, diagrams, inspector and guides remain available.</p>
      </section>
    </main>
  );
}
