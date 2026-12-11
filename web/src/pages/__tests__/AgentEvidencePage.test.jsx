import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";

const { run, useAppMode } = vi.hoisted(() => ({ run: vi.fn(), useAppMode: vi.fn() }));
vi.mock("../../utils/idJagAgentAdapter", async (actual) => ({ ...await actual(), runIdJagAgent: run, defaultAgentClient: () => ({ stub: true }) }));
vi.mock("../../mode/ModeContext", () => ({ useAppMode }));
vi.mock("../../components/JsonPane", () => ({ Json: () => null }));
vi.mock("../../agent-run/useRevealedHops", () => ({ default: ({ hops }) => ({ shown: hops, playing: false, replay: vi.fn(), skip: vi.fn() }) }));
import AgentEvidencePage from "../AgentEvidencePage";
import { AGENT_PROMPTS } from "../../utils/idJagAgentAdapter";

const success = { outcome: "PERMIT", reply: "Account data returned by get_record.", decision: { outcome: "PERMIT", text: "Resource engine allowed the call." }, hops: [{ n: 1, kind: "api-call", from: "bff", to: "mcp-as", verdict: "ok", title: "Call resource API", narrative: "Resource called", fact: "access token accepted", request: {}, response: { body: { ok: true } } }] };
beforeEach(() => { run.mockReset(); sessionStorage.clear(); useAppMode.mockReturnValue({ mode: "mock", status: "ready" }); });
afterEach(cleanup);

test("one All prompts picker fills the composer; Send drives the matched engine", async () => {
  run.mockResolvedValue(success);
  render(<AgentEvidencePage />);
  expect(screen.getByTestId("console-view")).toBeInTheDocument();
  const input = screen.getByTestId("composer-input");
  expect(screen.getAllByTestId("wtt-select")).toHaveLength(1);
  fireEvent.click(screen.getByTestId("extra-view-switch"));
  expect(screen.getByTestId("composer-input")).toBe(input);
  expect(screen.getAllByTestId("wtt-select")).toHaveLength(1);
  expect(screen.queryByTestId("wtt")).toBeNull();
  expect(["sequence", "reel", "topology", "tokens", "flow"].map((v) => screen.getByTestId(`evtab-${v}`).textContent)).toEqual(["Sequence", "Movie reel", "Topology", "Tokens", "Flow"]);
  fireEvent.change(screen.getByTestId("wtt-select"), { target: { value: "replay" } });
  expect(screen.getByTestId("composer-input")).toHaveValue("Show what happens when I replay a redeemed ID-JAG");
  expect(run).not.toHaveBeenCalled();
  // The shared picker waits 600 ms before sending; typed input does not.
  fireEvent.change(input, { target: { value: "Get my account data" } });
  await act(() => new Promise((resolve) => setTimeout(resolve, 650)));
  expect(run).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "Get my account data through ID-JAG" } });
  await waitFor(() => expect(screen.getByTestId("composer-send")).not.toBeDisabled());
  fireEvent.click(screen.getByTestId("composer-send"));
  await waitFor(() => expect(run).toHaveBeenCalledWith("Get my account data through ID-JAG", { live: false, client: { stub: true }, signal: expect.any(AbortSignal) }));
  expect(await screen.findByText("Account data returned by get_record.")).toBeInTheDocument();
  expect(screen.getByTestId("verdict-banner")).toHaveTextContent("ALLOWED");
});

test("the lab starter keeps its ID-JAG greeting instead of the AirGuard default", () => {
  render(<AgentEvidencePage />);
  expect(screen.getByRole("heading", { level: 2, name: "Try the ID-JAG playground as an agent run" })).toBeInTheDocument();
  expect(screen.queryByText("Welcome to Ping Air Agent, how can I help?")).toBeNull();
});

test("Start over aborts the discarded run and clears its UI", async () => {
  run.mockImplementation((_text, { signal }) => new Promise((_ok, fail) => { signal.addEventListener("abort", () => fail(signal.reason), { once: true }); }));
  render(<AgentEvidencePage />);
  fireEvent.change(screen.getByTestId("composer-input"), { target: { value: "Get my account data" } });
  fireEvent.click(screen.getByTestId("composer-send"));
  fireEvent.click(screen.getByTestId("extra-view-switch"));
  act(() => { window.dispatchEvent(new CustomEvent("lab:top-menu-reset")); });
  expect(run.mock.calls[0][1].signal.aborted).toBe(true);
  await expect(run.mock.results[0].value).rejects.toMatchObject({ name: "AbortError" });
  await waitFor(() => expect(screen.queryByText("Account data returned by get_record.")).toBeNull());
  expect(screen.getByTestId("evidence-count")).toHaveTextContent("nothing run yet");
  expect(screen.getByTestId("composer-input")).toHaveValue("");
});

test("Console preset fills and immediately runs once; Show details preserves the draft and run", async () => {
  run.mockResolvedValue(success);
  render(<AgentEvidencePage />);
  fireEvent.click(screen.getByTestId("console-prompt-account"));
  await waitFor(() => expect(run).toHaveBeenCalledOnce());
  expect(await screen.findByText("Account data returned by get_record.")).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Category" })).toHaveValue("Exchange & resource access");
  expect(screen.getAllByTestId("agent-mode")).toHaveLength(1);
  expect(screen.getByTestId("composer-input")).toHaveValue(AGENT_PROMPTS[0].text);
  const input = screen.getByTestId("composer-input");
  fireEvent.change(input, { target: { value: "A draft which must survive both destinations" } });
  fireEvent.click(screen.getByTestId("extra-view-switch"));
  expect(screen.getAllByTestId("agent-mode")).toHaveLength(1);
  expect(screen.getByTestId("agent-mode")).toHaveTextContent("MOCK");
  expect(screen.getByTestId("composer-input")).toBe(input);
  expect(input).toHaveValue("A draft which must survive both destinations");
  expect(screen.getByTestId("verdict-banner")).toHaveTextContent("ALLOWED");
  expect(run).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByTestId("extra-view-switch"));
  expect(screen.getByTestId("composer-input")).toBe(input);
  expect(input).toHaveValue("A draft which must survive both destinations");
  expect(screen.getByText("Account data returned by get_record.")).toBeInTheDocument();
  expect(run).toHaveBeenCalledOnce();
});

test("Real uses the same page, stubbed run and preflight wiring, with a REAL badge", async () => {
  useAppMode.mockReturnValue({ mode: "live", status: "ready" });
  run.mockResolvedValue({ ...success, outcome: "DENY", reply: "The playground refused the exchange.", decision: { outcome: "DENY", text: "Sign in first." } });
  sessionStorage.setItem("agentRun.console:id-jag", JSON.stringify("details"));
  render(<AgentEvidencePage />);
  expect(screen.getByTestId("agent-mode")).toHaveTextContent("REAL");
  fireEvent.change(screen.getByTestId("composer-input"), { target: { value: "Get my account data" } });
  fireEvent.click(screen.getByTestId("composer-send"));
  await waitFor(() => expect(run).toHaveBeenCalledWith("Get my account data", { live: true, client: { stub: true }, signal: expect.any(AbortSignal) }));
  await screen.findByText("The playground refused the exchange.");
  expect(await screen.findByTestId("verdict-banner")).toHaveTextContent("REFUSED");
});

test("the Console has the lead, four steps, full-width initial diagram, then the composer below it", () => {
  const { container } = render(<AgentEvidencePage />);
  const console = screen.getByTestId("console-view");
  expect(within(console).getByRole("heading", { level: 1, name: "ID-JAG Agent Console" }).parentElement.nextElementSibling).toHaveClass("console-summary");
  expect(screen.getByRole("list", { name: "How the agent works" }).children).toHaveLength(4);
  expect(container.querySelector(".console-intro").nextElementSibling).toHaveClass("console-diagram");
  expect(container.querySelector(".console-diagram").nextElementSibling).toHaveClass("console-grid");
  expect(console.querySelector(".console-diagram")).toContainElement(console.ownerDocument.querySelector(".console-diagram__canvas"));
  expect(console.querySelector(".console-chat")).toContainElement(screen.getByTestId("composer-input"));
  expect(screen.getByTestId("console-diagram-canvas")).toHaveStyle({ height: "226px" });
  expect(screen.getByTestId("topology-canvas")).toBeInTheDocument();
  expect(screen.queryByTestId("topology-empty")).toBeNull();
  for (const id of ["agent", "bff", "idp", "mcp-as", "mcp"]) expect(screen.getByTestId(`tp-node-${id}`)).toBeInTheDocument();
  expect(screen.getByTestId("console-empty-run")).toBeInTheDocument();
});

test("a reported hop lights its own route on the full initial cast; Reset restores the first view", async () => {
  run.mockResolvedValue(success);
  render(<AgentEvidencePage />);
  const positions = () => ["agent", "bff", "idp", "mcp-as", "mcp"].map((id) => document.querySelector(`[data-id="${id}"]`)?.getAttribute("transform"));
  const before = positions();
  fireEvent.click(screen.getByTestId("console-prompt-account"));
  await screen.findByText("Account data returned by get_record.");
  expect(screen.getByTestId("topology-canvas")).toHaveTextContent("1. Call resource API");
  expect(positions()).toEqual(before);
  for (const id of ["agent", "bff", "idp", "mcp-as", "mcp"]) expect(screen.getByTestId(`tp-node-${id}`)).toBeInTheDocument();
  act(() => { window.dispatchEvent(new CustomEvent("lab:top-menu-reset")); });
  expect(screen.getByTestId("composer-input")).toHaveValue("");
  expect(screen.queryByText("Account data returned by get_record.")).toBeNull();
  expect(screen.queryByText("1. Call resource API")).toBeNull();
  for (const id of ["agent", "bff", "idp", "mcp-as", "mcp"]) expect(screen.getByTestId(`tp-node-${id}`)).toBeInTheDocument();
});
