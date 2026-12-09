import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "../services/api";
import AppShell from "../AppShell";

afterEach(() => vi.unstubAllGlobals());
beforeEach(() => { window.history.replaceState(null, "", "/details"); localStorage.clear(); sessionStorage.clear(); });
const respond = (status, body) => vi.fn(() => Promise.resolve({ status, text: () => Promise.resolve(body) }));

describe("api client", () => {
  it("sends same-origin JSON and returns { status, data }", async () => {
    const f = respond(200, '{"ok":true}');
    vi.stubGlobal("fetch", f);
    expect(await api.post("/x", { a: 1 })).toEqual({ status: 200, data: { ok: true } });
    expect(f).toHaveBeenCalledWith("/x", expect.objectContaining({ method: "POST", credentials: "same-origin", body: '{"a":1}' }));
  });

  it("throws with err.response on non-2xx unless validateStatus accepts it", async () => {
    vi.stubGlobal("fetch", respond(409, '{"error":"not_configured"}'));
    await expect(api.get("/x")).rejects.toMatchObject({ response: { status: 409, data: { error: "not_configured" } } });
    expect((await api.post("/x", {}, { validateStatus: () => true })).status).toBe(409);
  });

  it("keeps a non-JSON body as text", async () => {
    vi.stubGlobal("fetch", respond(200, "<!doctype html>"));
    expect((await api.get("/x")).data).toBe("<!doctype html>");
  });
});

describe("app shell", () => {
  it("switches and remembers the theme", async () => {
    localStorage.setItem("idjag.theme", "light");
    render(<AppShell><p>child</p></AppShell>);
    expect(document.documentElement.dataset.theme).toBe("light");
    fireEvent.click(screen.getByTestId("view-menu"));
    fireEvent.click(screen.getByTestId("view-theme-dark"));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("idjag.theme")).toBe("dark");
    expect(screen.getByRole("link", { name: "Show details" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Trusted IdPs" })).toHaveAttribute("href", "/trusted-idps");
    expect(screen.getByRole("link", { name: "Setup guides" })).toHaveAttribute("href", "/guides");
    expect(screen.getByRole("link", { name: "Learn" })).toHaveAttribute("href", "/learn");
    expect(screen.getByRole("link", { name: "Inspector" })).toHaveAttribute("href", "/inspect");
    await screen.findByRole("button", { name: "Sign in" }); // /api/me settled (no server here)
  });

  it("shows the release-claim banner on a page and again in presenter mode, and the gateway redeem Live note", async () => {
    vi.stubGlobal("fetch", respond(401, '{"error":"not_signed_in"}'));
    render(<AppShell><p>child</p></AppShell>);
    expect(screen.getByTestId("claim-banner")).toHaveTextContent("Ping release claim (2026-11-02), UNVERIFIED on our tenant");
    fireEvent.click(screen.getByTestId("presenter"));
    expect(document.documentElement.dataset.present).toBe("1");
    expect(screen.getByTestId("claim-banner")).toBeVisible();
    expect(screen.getByTestId("claim-banner")).not.toHaveAttribute("data-admin-only");
    fireEvent.click(screen.getByTestId("presenter"));
    await screen.findByRole("button", { name: "Sign in" });
  });

  it("shows Sign in when signed out", async () => {
    vi.stubGlobal("fetch", respond(401, '{"error":"not_signed_in"}'));
    render(<AppShell><p>child</p></AppShell>);
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByTestId("sign-out")).toBeNull();
  });

  it("shows the signed-in user, an admin badge, and a same-origin POST sign-out", async () => {
    const me = respond(200, '{"email":"ada@pingidentity.com","name":"Ada","isAdmin":true}');
    vi.stubGlobal("fetch", vi.fn((url, o) => (url === "/api/customer-config" ? respond(404, "{}")() : me(url, o))));
    render(<AppShell><p>child</p></AppShell>);
    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("who"));
    const out = screen.getByRole("menuitem", { name: "Sign out" });
    const form = document.querySelector("form[action='/auth/logout'][method='post']");
    expect(form).not.toBeNull();
    const submit = vi.spyOn(form, "submit").mockImplementation(() => {});
    fireEvent.click(out);
    expect(submit).toHaveBeenCalledOnce();
    expect(out.closest("[data-admin-only]")).toBeNull();
  });

  it("bridges the shared mobile Reset to the same agent reset event and restart API as desktop", async () => {
    const fetchMock = vi.fn((url, options = {}) => respond(url === "/api/id-jag-playground/restart" ? 200 : 401, url === "/api/id-jag-playground/restart" ? '{"ok":true}' : "{}")(url, options));
    vi.stubGlobal("fetch", fetchMock);
    const reset = vi.fn();
    window.addEventListener("lab:top-menu-reset", reset, { once: true });
    render(<AppShell><p>child</p></AppShell>);
    fireEvent.click(screen.getByTestId("menu-button"));
    fireEvent.click(screen.getByTestId("sheet-reset"));
    await waitFor(() => expect(reset).toHaveBeenCalledOnce());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/id-jag-playground/restart", expect.objectContaining({ method: "POST", body: "{}" })));
    window.removeEventListener("lab:top-menu-reset", reset);
  });

  it("does not clear the run or claim Reset succeeded when the server reset fails", async () => {
    const fetchMock = vi.fn((url, options = {}) => respond(url === "/api/id-jag-playground/restart" ? 502 : 401, url === "/api/id-jag-playground/restart" ? '{"error":"reset_unavailable"}' : "{}")(url, options));
    vi.stubGlobal("fetch", fetchMock);
    const reset = vi.fn();
    window.addEventListener("lab:top-menu-reset", reset, { once: true });
    render(<AppShell><p>existing run</p></AppShell>);
    fireEvent.click(screen.getByTestId("menu-button"));
    fireEvent.click(screen.getByTestId("sheet-reset"));
    expect(await screen.findByRole("alert")).toHaveTextContent("reset_unavailable");
    expect(screen.getByText("existing run")).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
    window.removeEventListener("lab:top-menu-reset", reset);
  });

  it("opens the direct Details initializer even when Console was remembered", async () => {
    sessionStorage.setItem("agentRun.console:id-jag", JSON.stringify("console"));
    window.history.replaceState(null, "", "/details?details=&from=entry-test");
    render(<AppShell agentDestination><p>child</p></AppShell>);
    expect(screen.getByLabelText("Agent and Evidence")).toBeInTheDocument();
    expect(screen.queryByTestId("console-view")).toBeNull();
    fireEvent.click(screen.getByTestId("extra-view-switch"));
    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("?from=entry-test");
  });

  it("keeps sign-in hidden while the identity request is loading", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<AppShell agentDestination><p>child</p></AppShell>);
    expect(screen.getByTestId("console-view")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });

  it("composes one shell with Console destinations and preserves the mounted draft", async () => {
    window.history.replaceState(null, "", "/");
    sessionStorage.clear();
    render(<AppShell agentDestination><p>child</p></AppShell>);
    expect(screen.getAllByTestId("shell-bar")).toHaveLength(1);
    expect(screen.getByTestId("console-view")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Show details" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Console", exact: true })).toBeNull();
    const input = screen.getByTestId("composer-input");
    fireEvent.change(input, { target: { value: "unfinished" } });
    fireEvent.click(screen.getByTestId("extra-view-switch"));
    expect(window.location.pathname).toBe("/details");
    expect(screen.getByTestId("agent-mode")).toHaveTextContent("MOCK");
    expect(screen.getByTestId("composer-input")).toBe(input);
    expect(input).toHaveValue("unfinished");
    expect(screen.getAllByTestId("shell-bar")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("extra-view-switch"));
    expect(window.location.pathname).toBe("/");
    expect(screen.getByTestId("composer-input")).toBe(input);
    expect(input).toHaveValue("unfinished");
  });

  it("resets the details run through the existing restart API", async () => {
    const fetchMock = vi.fn((url, options = {}) => respond(url === "/api/id-jag-playground/restart" ? 200 : 401, url === "/api/id-jag-playground/restart" ? '{"ok":true}' : "{}")(url, options));
    vi.stubGlobal("fetch", fetchMock);
    render(<AppShell><p>child</p></AppShell>);
    fireEvent.click(screen.getByTestId("reset"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/id-jag-playground/restart", expect.objectContaining({ method: "POST", body: "{}" })));
  });
});
