// / must not pretend to be the Console or silently substitute Details before the shared component is published.
import "./AgentEvidencePage.css";

export default function ConsoleBlockedPage() {
  return (
    <main className="page console-blocked-page">
      <section className="card">
        <p className="kicker">BLOCKED: kit, ConsoleViews not published</p>
        <h1>The Console is not available yet</h1>
        <p>This lab will open on the shared <code>ConsoleViews</code> component. No lab-owned Console is used as a substitute.</p>
        <p><a href="/details">Show details</a> to use Agent + Evidence, or return to the <a href="/playground">Playground</a>.</p>
      </section>
    </main>
  );
}
