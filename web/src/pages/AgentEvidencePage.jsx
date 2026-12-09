import AgentRunPage from "./AgentRunPage.jsx";
import { useAppMode } from "../mode/ModeContext.jsx";
import "./AgentEvidencePage.css";

// Both destinations retain this mounted host, its controlled composer and its engine run.
export default function AgentEvidencePage({ onViewChange } = {}) {
  const mode = useAppMode();
  return <div className="agent-evidence-host">
    <div className="agent-evidence-console-status"><span className="agent-evidence-mode" data-testid="agent-mode">{mode?.mode === "live" ? "REAL" : "MOCK"}</span></div>
    <AgentRunPage onViewChange={onViewChange} />
  </div>;
}
