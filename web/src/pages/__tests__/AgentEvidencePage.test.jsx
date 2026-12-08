import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";

const { run, useAppMode } = vi.hoisted(() => ({ run: vi.fn(), useAppMode: vi.fn() }));
vi.mock("../../utils/idJagAgentAdapter", async (actual) => ({ ...await actual(), runIdJagAgent: run, defaultAgentClient: () => ({ stub: true }) }));
vi.mock("../../mode/ModeContext", () => ({ useAppMode }));
vi.mock("../../components/JsonPane", () => ({ Json: () => null }));
vi.mock("../../agent-run/useRevealedHops", () => ({ default: ({ hops }) => ({ shown: hops, playing: false, replay: vi.fn(), skip: vi.fn() }) }));
import AgentEvidencePage from "../AgentEvidencePage";

const success = { outcome: "PERMIT", reply: "Account data returned by get_record.", decision: { outcome: "PERMIT", text: "Resource engine allowed the call." }, hops: [{ n: 1, kind: "api-call", from: "bff", to: "mcp-as", verdict: "ok", title: "Call resource API", narrative: "Resource called", fact: "access token accepted", request: {}, response: { body: { ok: true } } }] };
beforeEach(() => { run.mockReset(); useAppMode.mockReturnValue({ mode: "mock", status: "ready" }); });
afterEach(cleanup);

test("one All prompts picker fills the composer; Send drives the matched engine", async () => {
  run.mockResolvedValue(success);
  render(<AgentEvidencePage />);
  expect(screen.getAllByTestId("wtt-select")).toHaveLength(1);
  expect(screen.queryByTestId("wtt")).toBeNull();
  expect(["sequence", "reel", "topology", "tokens", "flow"].map((v) => screen.getByTestId(`evtab-${v}`).textContent)).toEqual(["Sequence", "Movie reel", "Topology", "Tokens", "Flow"]);
  fireEvent.change(screen.getByTestId("wtt-select"), { target: { value: "replay" } });
  expect(screen.getByTestId("composer-input")).toHaveValue("Show what happens when I replay a redeemed ID-JAG");
  expect(run).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId("composer-send"));
  await waitFor(() => expect(run).toHaveBeenCalledWith("Show what happens when I replay a redeemed ID-JAG", { live: false, client: { stub: true }, signal: expect.any(AbortSignal) }));
  expect(await screen.findByText("Account data returned by get_record.")).toBeInTheDocument();
  expect(screen.getByTestId("verdict-banner")).toHaveTextContent("ALLOWED");
});

test("Start over aborts the discarded run and clears its UI", async () => {
  run.mockImplementation((_text, { signal }) => new Promise((_ok, fail) => { signal.addEventListener("abort", () => fail(signal.reason), { once: true }); }));
  render(<AgentEvidencePage />);
  fireEvent.change(screen.getByTestId("composer-input"), { target: { value: "Get my account data" } });
  fireEvent.click(screen.getByTestId("composer-send"));
  window.dispatchEvent(new CustomEvent("lab:top-menu-reset"));
  expect(run.mock.calls[0][1].signal.aborted).toBe(true);
  await expect(run.mock.results[0].value).rejects.toMatchObject({ name: "AbortError" });
  await waitFor(() => expect(screen.queryByText("Account data returned by get_record.")).toBeNull());
  expect(screen.getByTestId("evidence-count")).toHaveTextContent("nothing run yet");
  expect(screen.getByTestId("composer-input")).toHaveValue("");
});

test("Real uses the same page, stubbed run and preflight wiring, with a REAL badge", async () => {
  useAppMode.mockReturnValue({ mode: "live", status: "ready" });
  run.mockResolvedValue({ ...success, outcome: "DENY", reply: "The playground refused the exchange.", decision: { outcome: "DENY", text: "Sign in first." } });
  render(<AgentEvidencePage />);
  expect(screen.getByTestId("agent-mode")).toHaveTextContent("REAL");
  fireEvent.change(screen.getByTestId("composer-input"), { target: { value: "Get my account data" } });
  fireEvent.click(screen.getByTestId("composer-send"));
  await waitFor(() => expect(run).toHaveBeenCalledWith("Get my account data", { live: true, client: { stub: true }, signal: expect.any(AbortSignal) }));
  expect(await screen.findByTestId("verdict-banner")).toHaveTextContent("REFUSED");
});
