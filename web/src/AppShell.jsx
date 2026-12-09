import VerifyMark from "./components/VerifyMark.jsx";
// Opened from Customer Agent LAB (UC-LEARN8, UC-LEARN9, UC25 and UC40 route here): strip + header Back only.
import ReturnLink from "./return-link/ReturnLink.jsx";
import { returnLinkFor } from "./return-link/returnTargets.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMe } from "./auth/useMe";
import { signIn } from "./utils/signIn";
import api from "./services/api";
import { CustomerProvider, useCustomer } from "./customer/CustomerConfig";
import SignInModal from "./components/SignInModal";
import { ModeProvider, useAppMode } from "./mode/ModeContext";
import AgentEvidencePage from "./pages/AgentEvidencePage.jsx";
import { startConsoleViewOf } from "./agent-run/ConsoleViews.jsx";
import { ClaimBanner, ModeBanner } from "./mode/ModeToggle";
import { PresentBar, PresentProvider, usePresent } from "./present/PresentMode";
import ShellBar from "./top-menu/ShellBar.jsx";
import { applyFontSize } from "./top-menu/TopMenu.jsx";
import TalkTrackDialog from "./talk-track/TalkTrackDialog.jsx";
import HelpDialog from "./help-dialog/HelpDialog.jsx";
import { HELP_SECTIONS } from "./helpContent";
import { pageTalkSteps } from "./story/StoryPanel";
import "./AppShell.css";

const THEME_KEY = "idjag.theme";
const SPEC_URL = "https://datatracker.ietf.org/doc/draft-ietf-oauth-identity-assertion-authz-grant/";
// The kit supplies a sign-out callback; the lab keeps its existing same-origin POST without editing the kit.
const signOut = (form) => form?.submit();
const PAGES = [["/", "Console"], ["/details", "Show details"], ["/playground", "Playground"], ["/trusted-idps", "Trusted IdPs", true], ["/guides", "Setup guides", true], ["/inspect", "Inspector"], ["/cimd", "CIMD tester"], ["/learn", "Learn"]];
const currentPage = () => {
  const p = window.location.pathname;
  return PAGES.find(([href]) => href !== "/" && p.startsWith(href))?.[0] || "/";
};

function initialTheme() {
  try { const t = localStorage.getItem(THEME_KEY); if (t === "light" || t === "dark") return t; } catch { /* storage blocked */ }
  return "auto";
}

/** The lab's customer branding and authentication ride in the standard kit's existing slots. */
function Shell({ children, agentDestination }) {
  const [agentView, setAgentView] = useState(() => ({ view: startConsoleViewOf("id-jag"), extra: null }));
  // Same component and no view key: Console and Details retain the whole agent host subtree.
  const publishView = useCallback((view, extra) => setAgentView({ view, extra }), []);
  const [theme, setTheme] = useState(initialTheme);
  const [fontStep, setFontStep] = useState(() => { try { return localStorage.getItem("idjag-font") || "M"; } catch { return "M"; } });
  useEffect(() => { applyFontSize(fontStep); try { localStorage.setItem("idjag-font", fontStep); } catch { /* blocked */ } }, [fontStep]);
  const me = useMe();
  const customer = useCustomer();
  const mode = useAppMode();
  const present = usePresent();
  const [talkOpen, setTalkOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const signOutForm = useRef(null);
  const shell = useRef(null);
  const here = currentPage();
  useEffect(() => { if (theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; }, [theme]);
  // ShellBar owns its anchors and cannot accept arbitrary per-item props; preserve the lab's presenter-only tags in this layer.
  useEffect(() => {
    for (const link of shell.current?.querySelectorAll(".shell-bar__nav a") || []) {
      if (PAGES.some(([href, , admin]) => admin && href === link.getAttribute("href"))) link.dataset.adminOnly = "";
      else link.removeAttribute("data-admin-only");
    }
  });
  const pickTheme = (next) => {
    try { if (next === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, next); } catch { /* not remembered */ }
    setTheme(next);
  };
  const items = [
    // On the persistent agent host only the kit's emitted switches may change Console/Details;
    // native duplicate anchors would reload and throw away the conversation and run.
    ...PAGES.filter(([id]) => !agentDestination || !["/", "/details"].includes(id)).map(([id, label]) => ({ id, label, href: id })),
    ...(me?.isAdmin ? [{ id: "/account-requests", label: "Account requests", href: "/account-requests" }] : []),
    { id: "ietf", label: "IETF draft", href: SPEC_URL },
  ];
  const brandMark = <span className="id-jag-brand-marks"><img src="/branding/ping-logo.png" alt="" /><span role="img" aria-label="Ping Identity" className="id-jag-brand-a11y">Ping Identity</span>{customer.brand?.logoUrl && <img src={customer.brand.logoUrl} alt="" />}</span>;
  const extra = <><span className="id-jag-verify"><VerifyMark id="id-jag-standalone" /></span>{me?.isAdmin && <span className="shell-badge" data-admin-only="">Admin</span>}</>;

  const [resetError, setResetError] = useState("");
  const resetting = useRef(false);
  const resetLab = async () => {
    if (resetting.current) return;
    resetting.current = true;
    try {
      await api.post("/api/id-jag-playground/restart", {});
      setResetError("");
      window.dispatchEvent(new CustomEvent("lab:top-menu-reset"));
    } catch (err) {
      setResetError(err?.response?.data?.message || err?.response?.data?.error || "The server could not reset the lab. Your previous run has not been cleared; try again.");
    } finally { resetting.current = false; }
  };

  const shellBar = {
    brand: { mark: brandMark, name: customer.name || "ID-JAG Kit", href: "/" },
    nav: { items, current: here },
    postman: { repo: "curtismu7/id-jag-standalone-LAB", slug: "id-jag-standalone-lab" },
    mode: mode?.status === "ready" ? {
      // The lab keeps its internal "live" id; the standard UI calls the same mode "Real".
      value: mode.mode === "live" ? "real" : "mock",
      onChange: (v) => mode.choose(v === "real" ? "live" : "mock"),
      realAvailable: mode.switching ? false : mode.live?.ready,
      realHint: mode.live?.ready ? undefined : `Live needs: ${(mode.live?.missing || []).join(", ")}`,
    } : undefined,
    onReset: here === "/" || here === "/details" ? resetLab : undefined,
    theme: { value: theme, onChange: pickTheme },
    fontSize: { value: fontStep, onChange: setFontStep },
    present: { active: present?.present, onToggle: () => present?.set(!present?.present), label: "Present" },
    talkTrack: { active: talkOpen, onToggle: () => setTalkOpen((v) => !v) },
    help: { onClick: () => setHelpOpen(true), title: "What this lab is, and what is simulated" },
    version: mode?.version || null,
    showSignIn: me !== undefined,
    signedIn: { subject: me ? (me.name || me.email) : null, onSignIn: () => signIn(), onSignOut: () => signOut(signOutForm.current) },
    returnTo: returnLinkFor("id-jag-standalone"),
    shelf: { credentials: "omit" },
    extra: { node: extra, sheet: me?.isAdmin ? <span className="shell-badge">Admin</span> : null },
  };
  if (agentDestination) {
    children = <AgentEvidencePage onViewChange={publishView} />;
    shellBar.extra = { node: <>{extra}{agentView.extra?.node}</>, sheet: <>{shellBar.extra?.sheet}{agentView.extra?.sheet}</> };
    // Start over stays here as an allowed lab action because the kit only emits destination switches.
  }

  return (
    <div className="shell" ref={shell} onClickCapture={(event) => {
      if (event.target.closest?.('[data-testid="reset"]')) {
        // The shared desktop Reset dispatches lab:top-menu-reset after calling onReset.
        // The capture listener below suppresses only that duplicate dispatch, not mobile's bridge.
        const stopDuplicate = (e) => { e.stopImmediatePropagation(); window.removeEventListener('lab:top-menu-reset', stopDuplicate, true); };
        window.addEventListener('lab:top-menu-reset', stopDuplicate, true);
      }
      if (event.target.closest?.('[data-testid="sheet-reset"]')) void resetLab();
    }}>
      <ShellBar {...shellBar} />
      {me && <form ref={signOutForm} method="post" action="/auth/logout" hidden />}
      <ModeBanner />
      <ReturnLink app="id-jag-standalone" />
      <ClaimBanner />
      <PresentBar />
      {resetError && <p role="alert" className="claim-banner">{resetError}</p>}
      {children}
      <SignInModal />
      <TalkTrackDialog isOpen={talkOpen} onClose={() => setTalkOpen(false)} talk={pageTalkSteps()} />
      <HelpDialog isOpen={helpOpen} onClose={() => setHelpOpen(false)} sections={HELP_SECTIONS} docsUrl="https://github.com/curtismu7/id-jag-standalone-LAB#readme" />

    </div>
  );
}

export default function AppShell({ children, agentDestination }) {
  return <CustomerProvider><ModeProvider><PresentProvider><Shell agentDestination={agentDestination}>{children}</Shell></PresentProvider></ModeProvider></CustomerProvider>;
}
