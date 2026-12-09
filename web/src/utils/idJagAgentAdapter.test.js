import { describe, expect, test, vi } from "vitest";
import { AGENT_PROMPTS, matchAgentPrompt, runIdJagAgent, prepareLiveRun } from "./idJagAgentAdapter";
import { mockApi } from "./idJagPlaygroundMock";
import catalog from "../hop-detail/hop-catalog.json";
import { validateHop } from "../hop-detail/hopDetail.mjs";

describe("ID-JAG agent prompts", () => {
  test("offers the actual run and the four supported refusals in one catalogue", () => {
    expect(AGENT_PROMPTS).toHaveLength(5);
    expect(matchAgentPrompt("  get my ACCOUNT data through id-jag ").id).toBe("account");
    expect(matchAgentPrompt("replay a redeemed assertion").id).toBe("replay");
    expect(matchAgentPrompt("try client mismatch").id).toBe("client-mismatch");
  });

  test("unlisted words use the normal playground flow, without a model", () => {
    expect(matchAgentPrompt("Please help me with my profile").id).toBe("account");
  });

  test("a real Mock run is valid evidence and only reports calls the engine made", async () => {
    const run = await runIdJagAgent(AGENT_PROMPTS[0].text, { client: mockApi });
    expect(run.outcome).toBe("PERMIT");
    expect(run.hops.map((h) => h.kind)).toEqual(["token-exchange", "gateway-check", "api-call", "tools-list", "tool-dispatched", "agent-reply"]);
    expect(run.hops.at(-1).response.body.text).toBe("Sample result from get_record");
    for (const hop of run.hops) expect(validateHop(hop, catalog, { tokens: "raw" })).toEqual([]);
    expect(run.hops[1].stages.every((s) => s.result === "pass")).toBe(true);
    expect(run.hops.some((h) => h.verdict === "skip")).toBe(false);
    expect(run.hops[2].claimDiff.after.typ).toBeUndefined();
    expect(run.hops[2].claimDiff.after.aud).toBe("https://mcp.example.com/mcp");
    // jti is an identifier, not credential material; bearer tokens and session inputs are the values redaction must hide.
    expect(run.hops[0].request.body.subject_token).toBe("[redacted]");
    expect(run.hops[0].response.access_token).toBe("[redacted]");
    expect(run.hops[2].request.body.assertion).toBe("[redacted]");
    expect(run.hops[2].response.access_token).toBe("[redacted]");
    expect(run.hops[3].request.headers.Authorization).toBe("Bearer [redacted-jwt]");
  });

  for (const [id, error] of [["replay", "invalid_grant"], ["bad-signature", "invalid_grant"], ["client-mismatch", "invalid_client"], ["scope-not-granted", "invalid_scope"]]) {
    test(`${id} maps the real refusal and skips every unreached check`, async () => {
      const run = await runIdJagAgent(AGENT_PROMPTS.find((p) => p.id === id).text, { client: mockApi });
      expect(run.outcome).toBe("DENY");
      const refusal = run.hops.find((h) => h.kind === "gateway-check");
      expect(refusal.response.body.error).toBe(error);
      expect(refusal.decision.outcome).toBe("DENY");
      expect(run.hops.filter((h) => h.verdict === "skip")).toHaveLength(5);
      expect(run.hops.filter((h) => h.verdict === "skip").every((h) => h.fact === "not in this path")).toBe(true);
    });
  }

  test("a skipped negative test holds and never falls through to an unrelated redemption", async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: { skipped: true, pass: null, note: "Replay would use up your ID-JAG." } }) };
    const run = await runIdJagAgent("Replay a redeemed assertion", { client });
    expect(run.outcome).toBe("HOLD");
    expect(client.post).toHaveBeenCalledTimes(1);
    expect(run.hops[0].stages).toEqual([expect.objectContaining({ result: "skip" })]);
    expect(run.hops.filter((h) => h.verdict === "skip")).toHaveLength(6);
  });

  test("an unexpected negative-test result is a failure, not an authorization refusal", async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: { pass: false, note: "setup redeem failed" } }) };
    const run = await runIdJagAgent("Replay a redeemed assertion", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops[0].verdict).toBe("error");
    expect(client.post).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["an arbitrary proxy error", 404, "proxy_not_found"],
    ["rate limiting", 429, "rate_limited"],
    ["a missing/non-JSON payload", 429, null],
    ["an upstream server failure", 502, "invalid_grant"],
  ])("a negative-test %s is ERROR, never DENY", async (_name, status, error) => {
    // Mirror the reviewer’s contradictory pass:true boundary as well as the corrected server response.
    const client = { post: vi.fn().mockResolvedValue({ data: { pass: true, status, error } }) };
    const run = await runIdJagAgent("Ask for a scope the ID-JAG did not grant", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops[0]).toMatchObject({ verdict: "error" });
    expect(run.hops[0].decision).toBeUndefined();
    expect(run.decision.outcome).not.toBe("DENY");
    expect(client.post).toHaveBeenCalledTimes(1);
  });

  test("a negative-test result needs a genuine OAuth error, not just pass and status", async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: { pass: true, status: 400, error: "invalid_scope" } }) };
    const run = await runIdJagAgent("Ask for a scope the ID-JAG did not grant", { client });
    expect(run.outcome).toBe("DENY");
    expect(run.hops[0].decision).toMatchObject({ outcome: "DENY", by: "resource authorization server" });
  });

  test("a failed MCP tool is not called an authorization refusal", async () => {
    const client = { post: vi.fn(async (url, body) => ({ data: url.endsWith("/issue") ? { token: { claims: {} } }
      : url.endsWith("/inspect") ? { checks: [] }
        : url.endsWith("/redeem") ? { status: 200, token: { claims: {} } }
          : body.tool ? { result: { isError: true, content: [{ type: "text", text: "tool unavailable" }] } }
            : { tools: [{ name: "get_record" }], deniedTools: [] } })) };
    const run = await runIdJagAgent("Get my account data", { client, live: true, prepare: () => ({ ok: true, signedIn: true, checks: [] }) });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "tool-dispatched").verdict).toBe("error");
    expect(run.hops.at(-1).verdict).toBe("skip");
  });

  test("a 5xx redemption response is an error, not an authorization refusal", async () => {
    const client = { post: vi.fn(async (url) => ({ data: url.endsWith("/issue") ? { token: { claims: {} } } : url.endsWith("/inspect") ? { checks: [] } : { status: 502, response: { error: "Bad gateway" } } })) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "api-call").verdict).toBe("error");
  });

  test.each(["issue", "negative/replay"])("an issuer operational failure at /%s is ERROR without an OAuth decision", async (path) => {
    const client = { post: vi.fn(async () => { throw Object.assign(new Error("Bad gateway"), { response: { status: 502, data: { error: "id_jag_issue_failed", message: "Stub issuer failed (HTTP 429)" } } }); }) };
    const run = await runIdJagAgent(path === "issue" ? "Get my account data" : "Show what happens when I replay a redeemed ID-JAG", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.verdict === "error").decision).toBeUndefined();
    expect(run.decision.outcome).not.toBe("DENY");
  });

  test("a wrapped OAuth redemption refusal is DENY with the upstream payload", async () => {
    const data = { request: { endpoint: "POST https://mcp-as.example.com/token" }, status: 400, response: { error: "invalid_scope", error_description: "Scope refused by stub AS" }, token: null };
    const client = { post: vi.fn(async (url) => ({ data: url.endsWith("/issue") ? { token: { claims: {} } } : url.endsWith("/inspect") ? { checks: [] } : data })) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run).toMatchObject({ outcome: "DENY" });
    expect(run.hops.find((h) => h.kind === "api-call")).toMatchObject({ verdict: "deny", response: { status: 400, error_description: "Scope refused by stub AS" }, decision: { outcome: "DENY" } });
    expect(run.hops.find((h) => h.kind === "tool-dispatched").verdict).toBe("skip");
    expect(client.post).toHaveBeenCalledTimes(3);
  });

  test("the real rejected HTTP 422 redemption wrapper is DENY", async () => {
    const client = { post: vi.fn(async (url) => {
      if (url.endsWith("/issue")) return { data: { token: { claims: {} } } };
      if (url.endsWith("/inspect")) return { data: { checks: [] } };
      throw Object.assign(new Error("HTTP 422"), { response: { status: 422, data: { request: { endpoint: "POST https://mcp-as.example.com/token" }, status: 400, response: { error: "invalid_scope", error_description: "Scope refused by stub AS" }, token: null } } });
    }) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("DENY");
    expect(run.hops.find((h) => h.kind === "api-call")).toMatchObject({ verdict: "deny", response: { status: 400, error_description: "Scope refused by stub AS" }, decision: { reasons: ["invalid_scope: Scope refused by stub AS"] } });
    expect(run.reply).toContain("invalid_scope: Scope refused by stub AS");
    expect(run.hops.find((h) => h.kind === "tool-dispatched").verdict).toBe("skip");
  });

  test("an OAuth wrapper without its upstream status is ERROR, not an invented refusal", async () => {
    const client = { post: vi.fn(async (url) => {
      if (url.endsWith("/issue")) return { data: { token: { claims: {} } } };
      if (url.endsWith("/inspect")) return { data: { checks: [] } };
      throw Object.assign(new Error("HTTP 422"), { response: { status: 422, data: { response: { error: "invalid_scope", error_description: "Unverifiable upstream status" } } } });
    }) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "api-call")).toMatchObject({ verdict: "error", response: { status: 422 } });
    expect(run.hops.find((h) => h.kind === "api-call").decision).toBeUndefined();
  });

  test("the real HTTP 422 redemption transport failure is ERROR, not an authorization refusal", async () => {
    const client = { post: vi.fn(async (url) => {
      if (url.endsWith("/issue")) return { data: { token: { claims: {} } } };
      if (url.endsWith("/inspect")) return { data: { checks: [] } };
      throw Object.assign(new Error("HTTP 422"), { response: { status: 422, data: { status: 503, response: { error: "upstream_unavailable", message: "Stub AS unavailable" } } } });
    }) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "api-call")).toMatchObject({ verdict: "error", response: { status: 503, message: "Stub AS unavailable" } });
    expect(run.hops.find((h) => h.kind === "api-call").decision).toBeUndefined();
  });

  test("an arbitrary HTTP 4xx redemption response is an error, not an OAuth refusal", async () => {
    const client = { post: vi.fn(async (url) => ({ data: url.endsWith("/issue") ? { token: { claims: {} } } : url.endsWith("/inspect") ? { checks: [] } : { status: 422, response: { message: "Not an OAuth decision" } } })) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "api-call")).toMatchObject({ verdict: "error" });
    expect(run.hops.find((h) => h.kind === "api-call").decision).toBeUndefined();
  });

  test("a replay setup failure names inspection/gateway verification, never tool dispatch", async () => {
    const client = { post: vi.fn().mockResolvedValue({ data: { pass: false, note: "setup redeem failed (502 Bad gateway)" } }) };
    const run = await runIdJagAgent("Replay a redeemed assertion", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.reply).toContain("The playground could not complete the run. setup redeem failed");
    expect(run.hops.find((h) => h.kind === "tool-dispatched").verdict).toBe("skip");
  });

  for (const [name, mutate, kind] of [
    ["tools/list without tools", (url, data) => url.endsWith("/call") && !data.tool ? { request: { endpoint: "POST https://mcp.example.com/mcp" } } : null, "tools-list"],
    ["tools/call without a result", (url, data) => url.endsWith("/call") && data.tool ? { request: { endpoint: "POST https://mcp.example.com/mcp" } } : null, "tool-dispatched"],
    ["tools/call without agent text", (url, data) => url.endsWith("/call") && data.tool ? { result: { isError: false, content: [{ type: "image", data: "not-agent-text" }] } } : null, "tool-dispatched"],
  ]) {
    test(`a malformed successful response (${name}) is ERROR, never PERMIT`, async () => {
      const client = { post: vi.fn(async (url, body) => {
        const replacement = mutate(url, body);
        if (replacement) return { data: replacement };
        return { data: url.endsWith("/issue") ? { token: { claims: {} } }
          : url.endsWith("/inspect") ? { claims: { sub: "alice" }, checks: [] }
            : url.endsWith("/redeem") ? { status: 200, token: { claims: { aud: "resource" } } }
              : { tools: [{ name: "get_record" }], deniedTools: [] } };
      }) };
      const run = await runIdJagAgent("Get my account data", { client });
      expect(run.outcome).toBe("ERROR");
      expect(run.hops.find((h) => h.kind === kind).verdict).toBe("error");
      expect(run.hops.find((h) => h.kind === "agent-reply").verdict).toBe("skip");
      expect(run.reply).not.toContain("flow and resource call completed");
      if (kind === "tools-list") expect(client.post).toHaveBeenCalledTimes(4);
    });
  }

  test("an HTTP 200 tool error is ERROR without sending a successful agent reply", async () => {
    const client = { post: vi.fn(async (url, body) => ({ data: url.endsWith("/issue") ? { token: { claims: {} } }
      : url.endsWith("/inspect") ? { checks: [] }
        : url.endsWith("/redeem") ? { status: 200, token: { claims: {} } }
          : !body.tool ? { tools: [{ name: "get_record" }], deniedTools: [] }
            : { result: { isError: true, content: [] } } })) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "tool-dispatched").verdict).toBe("error");
    expect(run.hops.find((h) => h.kind === "agent-reply").verdict).toBe("skip");
  });

  test("an inspection transport failure identifies inspection, never a tool dispatch", async () => {
    const error = Object.assign(new Error("stub inspection unavailable"), { response: { status: 503, data: { error: "inspection_unavailable" } } });
    const client = { post: vi.fn(async (url) => {
      if (url.endsWith("/issue")) return { data: { token: { claims: {} } } };
      throw error;
    }) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.verdict === "error")).toMatchObject({ kind: "gateway-check", to: "mcp-as" });
    expect(run.hops.find((h) => h.kind === "tool-dispatched").verdict).toBe("skip");
    expect(client.post).toHaveBeenCalledTimes(2);
  });

  test("a wrapped MCP HTTP 503 is an ERROR, not an OAuth authorization refusal", async () => {
    const error = Object.assign(new Error("HTTP 422"), { response: { status: 422, data: { error: "mcp_http_503", message: "The MCP server answered HTTP 503.", mcpStatus: 503 } } });
    const client = { post: vi.fn(async (url, body) => {
      if (url.endsWith("/issue")) return { data: { token: { claims: {} } } };
      if (url.endsWith("/inspect")) return { data: { checks: [] } };
      if (url.endsWith("/redeem")) return { data: { status: 200, token: { claims: {} } } };
      if (url.endsWith("/call") && !body.tool) return { data: { tools: [{ name: "get_record" }], deniedTools: [] } };
      throw error;
    }) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.kind === "tool-dispatched")).toMatchObject({ verdict: "error" });
    expect(run.hops.find((h) => h.kind === "tool-dispatched").decision).toBeUndefined();
  });

  test.each([
    ["invalid_token", "Expired resource token"],
    ["insufficient_scope", "This resource needs another scope"],
  ])("a genuine OAuth resource refusal (%s) remains DENY", async (code, detail) => {
    const client = { post: vi.fn(async (url, body) => {
      if (url.endsWith("/issue")) return { data: { token: { claims: {} } } };
      if (url.endsWith("/inspect")) return { data: { checks: [] } };
      if (url.endsWith("/redeem")) return { data: { status: 200, token: { claims: {} } } };
      if (url.endsWith("/call") && !body.tool) return { data: { tools: [{ name: "get_record" }], deniedTools: [] } };
      throw Object.assign(new Error("OAuth resource refusal"), { response: { status: 403, data: { error: code, error_description: detail } } });
    }) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("DENY");
    expect(run.hops.find((h) => h.kind === "tool-dispatched")).toMatchObject({ verdict: "deny" });
    expect(run.hops.find((h) => h.kind === "tool-dispatched").decision.outcome).toBe("DENY");
  });

  test("an engine exception is not rendered as an authorization success", async () => {
    const client = { post: vi.fn().mockRejectedValue(Object.assign(new Error("offline"), { response: { data: { error: "resource_unreachable" } } })) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops.find((h) => h.verdict === "error").response.body.error).toBe("resource_unreachable");
    expect(run.hops.filter((h) => h.verdict === "skip")).toHaveLength(4);
  });

  test("an inspection execution failure is ERROR, not an authorization decision", async () => {
    const client = { post: vi.fn(async (url) => ({ data: url.endsWith("/issue") ? { token: { claims: {} } } : { checks: [{ id: "signature", status: "error", label: "Signature verification could not run", actual: "Stub JWKS unavailable" }] } })) };
    const run = await runIdJagAgent("Get my account data", { client });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops[1].verdict).toBe("error");
    expect(run.hops[1].decision).toBeUndefined();
  });

  for (const error of ["invalid_origin", "stale_agent_run", "no_id_jag", "no_access_token", "sign_in_required"]) {
    test(`playground ${error} is an unsuccessful run, not an OAuth refusal`, async () => {
      const client = { post: vi.fn().mockRejectedValue(Object.assign(new Error("playground did not run"), { response: { status: 409, data: { error } } })) };
      const run = await runIdJagAgent("Get my account data", { client });
      expect(run.outcome).toBe("ERROR");
      expect(run.hops[0].decision).toBeUndefined();
    });
  }

  test("cancelled mock work does not start the next stage", async () => {
    const controller = new AbortController();
    let listed = false;
    const client = { post: vi.fn(async (url, body, options) => {
      if (url.endsWith("/call") && !body.tool) { listed = true; return { data: { tools: [] } }; }
      if (url.endsWith("/redeem")) controller.abort();
      return mockApi.post(url, body, options);
    }) };
    await expect(runIdJagAgent("Get my account data", { client, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(listed).toBe(false);
  });
});

describe("Live uses the existing playground gate", () => {
  test("selects pf-as and runs its existing preflight before an exchange", async () => {
    const calls = [];
    const api = {
      get: vi.fn(async (url) => { calls.push(["GET", url]); return { data: { mode: "byo", signedIn: true, modes: [{ id: "pf-as", available: true }] } }; }),
      post: vi.fn(async (url, body) => { calls.push(["POST", url, body]); return { data: { mode: "pf-as", signedIn: true } }; }),
    };
    const result = await prepareLiveRun(api);
    expect(result.signedIn).toBe(true);
    expect(calls).toEqual([["GET", "/api/id-jag-playground/config"], ["POST", "/api/id-jag-playground/mode", { mode: "pf-as" }], ["GET", expect.stringMatching(/preflight\?step=issue&mode=pf-as/)]]);
  });

  test("failing preflight blocks the exchange and preserves its checks", async () => {
    const api = {
      get: vi.fn(async (url) => ({ data: url.includes("preflight") ? { checks: [{ id: "signin", label: "Issuer sign-in", status: "fail", detail: "Sign in first" }] } : { mode: "pf-as", signedIn: false } })),
      post: vi.fn(),
    };
    const prepared = await prepareLiveRun(api);
    const run = await runIdJagAgent("Get my account data", { client: api, live: true, prepare: () => prepared });
    expect(api.post).not.toHaveBeenCalledWith("/api/id-jag-playground/issue", expect.anything());
    expect(run.outcome).toBe("DENY");
    expect(run.reply).toContain("Sign in first");
    expect(run.hops[0].stages[0]).toMatchObject({ result: "fail", note: "Sign in first" });
    expect(run.hops.filter((h) => h.verdict === "skip")).toHaveLength(5);
  });

  test("preflight transport failure is an error, makes no token request, and skips dependent hops", async () => {
    const api = { post: vi.fn() };
    const offline = Object.assign(new Error("stub upstream offline"), { response: { status: 503, data: { error: "upstream_unreachable" } } });
    const run = await runIdJagAgent("Get my account data", { client: api, live: true, prepare: () => Promise.reject(offline) });
    expect(run.outcome).toBe("ERROR");
    expect(run.hops[0]).toMatchObject({ kind: "gateway-check", verdict: "error" });
    expect(run.hops[0].decision).toBeUndefined();
    expect(api.post).not.toHaveBeenCalled();
    expect(run.hops.filter((h) => h.verdict === "skip")).toHaveLength(5);
  });

  test("an OAuth HTTP refusal remains a refusal, not a transport error", async () => {
    const api = { post: vi.fn().mockRejectedValue(Object.assign(new Error("HTTP 403"), { response: { status: 403, data: { error: "invalid_scope", error_description: "Scope refused by stub AS" } } })) };
    const run = await runIdJagAgent("Get my account data", { client: api, live: true, prepare: () => ({ ok: true, signedIn: true, checks: [] }) });
    expect(run.outcome).toBe("DENY");
    expect(run.hops[1].verdict).toBe("deny");
    expect(run.hops.filter((h) => h.verdict === "skip")).toHaveLength(4);
  });

  test("a fully stubbed Real run keeps redacted claims and proves the Real branch is required", async () => {
    const makeClient = () => ({ post: vi.fn(async (url, body) => {
      const data = url.endsWith("/issue") ? { token: { claims: {} } }
        : url.endsWith("/inspect") ? { claims: { sub: "alice", scope: "mcp:read" }, checks: [{ id: "signature", status: "pass" }] }
          : url.endsWith("/redeem") ? { status: 200, token: { claims: { aud: "resource" } } }
            : url.endsWith("/call") && !body.tool ? { tools: [{ name: "get_record" }], deniedTools: [] }
              : { result: { isError: false, content: [{ type: "text", text: "Stubbed resource answer" }] } };
      return { data };
    }) });
    const prepared = { ok: true, signedIn: true, checks: [{ id: "signin", status: "pass" }] };
    const real = await runIdJagAgent("Get my account data", { client: makeClient(), live: true, prepare: () => prepared });
    expect(real.outcome).toBe("PERMIT");
    expect(real.hops.every((h) => h.mock === false)).toBe(true);
    expect(real.hops.map((h) => h.kind)).toEqual(["sign-in", "token-exchange", "gateway-check", "api-call", "tools-list", "tool-dispatched", "agent-reply"]);
    for (const hop of real.hops) expect(validateHop(hop, catalog)).toEqual([]);

    // Mutation guard: remove the Real branch and this exact stub must not produce a signed-in Real run.
    const withoutRealBranch = await runIdJagAgent("Get my account data", { client: makeClient(), live: false, prepare: () => prepared });
    expect(withoutRealBranch.hops.some((h) => h.kind === "sign-in")).toBe(false);
    expect(withoutRealBranch.hops.some((h) => h.mock === false)).toBe(false);
  });
});
