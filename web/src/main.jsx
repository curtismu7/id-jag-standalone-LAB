// Fonts are bundled with the app, so the page loads nothing from outside it (Mock mode makes no outbound calls):
// Montserrat for text, IBM Plex Mono for code.
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/montserrat/800.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./top-menu/top-menu.css";
import "./standalone-ui.css";
import "./components/JsonPane.css";
import "./components/VerifyMark.css";
import "./agent-run/agent-run.css";
import "./agent-run/ping-spinner.css";
import "./evidence/evidence.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AppShell from "./AppShell";
import IdJagPlaygroundPage from "./pages/IdJagPlaygroundPage";
import ConsoleFallbackPage from "./pages/AgentEvidencePage";
import IdJagPlaygroundDiagramPage from "./pages/IdJagPlaygroundDiagramPage";
import TrustedIdpsPage from "./pages/TrustedIdpsPage";
import GuidesPage from "./pages/GuidesPage";
import LearnPage from "./pages/LearnPage";
import InspectPage from "./pages/InspectPage";
import CimdTesterPage from "./pages/CimdTesterPage";
import RegisterPage from "./pages/RegisterPage";
import AccountRequestsPage from "./pages/AccountRequestsPage";

// No router: the page is picked by path (the server answers every path with index.html).
// One agent host owns Console and Details; ConsoleViews publishes only their path and shell controls.
const path = window.location.pathname;
const agentDestination = path === "/" || path === "/details";
const Page = path.startsWith("/diagram/") ? IdJagPlaygroundDiagramPage
  : path.startsWith("/trusted-idps") ? TrustedIdpsPage
    : path.startsWith("/guides") ? GuidesPage
      : path.startsWith("/learn") ? LearnPage
        : path.startsWith("/inspect") ? InspectPage
          : path.startsWith("/cimd") ? CimdTesterPage
            : path.startsWith("/register") ? RegisterPage
              : path.startsWith("/account-requests") ? AccountRequestsPage
                : path.startsWith("/playground") ? IdJagPlaygroundPage
                  : agentDestination ? null : ConsoleFallbackPage; // AppShell owns / and /details; retained fallback for an unknown path.

// Direct Details must win over a remembered Console view. The kit reads this documented initializer;
// AgentRunPage removes it again on the return trip, leaving that clean URL for reloads.
export function prepareAgentEntry(pathname = window.location.pathname, href = window.location.href) {
  if (pathname !== "/details" || new URL(href).searchParams.has("details")) return;
  const url = new URL(href);
  url.searchParams.set("details", "");
  window.history.replaceState(null, "", url);
}
prepareAgentEntry(path);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AppShell agentDestination={agentDestination}>{Page && <Page />}</AppShell>
  </StrictMode>,
);
