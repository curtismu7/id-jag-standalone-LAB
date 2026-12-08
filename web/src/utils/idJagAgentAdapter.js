import api from "../services/api";
import { mockApi } from "./idJagPlaygroundMock";
import catalog from "../hop-detail/hop-catalog.json";
import { enrichHop } from "../hop-detail/hopDetail.mjs";

export const API = "/api/id-jag-playground";
export const AGENT_PROMPTS = [
  { id: "account", text: "Get my account data through ID-JAG", group: "Exchange and resource access" },
  { id: "replay", text: "Show what happens when I replay a redeemed ID-JAG", group: "Expected refusals" },
  { id: "bad-signature", text: "Try an ID-JAG with a tampered signature", group: "Expected refusals" },
  { id: "client-mismatch", text: "Try redeeming an ID-JAG with a different client", group: "Expected refusals" },
  { id: "scope-not-granted", text: "Ask for a scope the ID-JAG did not grant", group: "Expected refusals" },
];

// Deliberately a deterministic catalogue matcher: typed requests that are not a named refusal use the ordinary account run.
export function matchAgentPrompt(text) {
  const words = String(text || "").trim().toLowerCase();
  return AGENT_PROMPTS.find((p) => words === p.text.toLowerCase())
    || AGENT_PROMPTS.find((p) => p.id !== "account" && (words.includes(p.id) || (p.id === "replay" && /replay|redeemed again/.test(words)) || (p.id === "bad-signature" && /tamper|bad signature/.test(words)) || (p.id === "client-mismatch" && /different client|client mismatch/.test(words)) || (p.id === "scope-not-granted" && /scope.*not|ungranted scope/.test(words))))
    || AGENT_PROMPTS[0];
}

export async function prepareLiveRun(client) {
  let { data: config } = await client.get(`${API}/config`);
  if (config.mode !== "pf-as") config = (await client.post(`${API}/mode`, { mode: "pf-as" })).data;
  const { data } = await client.get(`${API}/preflight?${new URLSearchParams({ step: "issue", mode: "pf-as", origin: window.location.origin })}`);
  const checks = Array.isArray(data?.checks) ? data.checks : [{ id: "preflight", label: "Pre-flight checks ran", status: "fail", detail: "The server did not return its playground pre-flight checks." }];
  return { ok: !checks.some((c) => c.status === "fail"), checks, signedIn: !!config.signedIn };
}

function errorData(value) {
  const { endpoint, url, method, body, ...rest } = value || {};
  return { ...rest, body: body ?? rest };
}
function httpPart(value, fallback = {}) {
  if (!value) return fallback;
  const { endpoint, url, method, authorization, body, wwwAuthenticate, ...rest } = value;
  const out = { ...rest };
  if (endpoint || url || method) {
    const [verb, address] = endpoint ? endpoint.split(/\s+/, 2) : [method || "POST", url];
    out.method = verb; out.url = address;
  }
  if (authorization) out.headers = { Authorization: authorization };
  if (wwwAuthenticate) out.headers = { ...(out.headers || {}), "WWW-Authenticate": wwwAuthenticate };
  if (body !== undefined) out.body = body;
  return out;
}
const bodyOf = (error) => error?.response?.data || { error: "request_failed", error_description: error?.message || "The playground step failed." };
const refusalText = (d) => [d?.error, d?.error_description, d?.message, d?.note].filter(Boolean).join(": ") || "The playground did not return a result.";
const isRefusal = (r) => !r?.skipped && r?.pass === true && typeof r?.status === "number" && r.status >= 400 && r.status < 500;
// HTTP transport/configuration failures are not policy refusals. An OAuth error returned by a 4xx response is.
const isOAuthRefusal = (e) => {
  const status = e?.response?.status;
  const code = e?.response?.data?.error || e?.response?.data?.response?.error;
  return (status === 401 || status === 403) || (status >= 400 && status < 500 && typeof code === "string" && code !== "not_configured");
};
function failureHop(error, kind, from, to, next, live) {
  const data = bodyOf(error);
  const status = error?.response?.status;
  const verdict = isOAuthRefusal(error) ? "deny" : "error";
  return next(kind, from, to, verdict, { ...data, status }, verdict === "deny" ? { decision: { outcome: "DENY", by: "existing playground authorization checks", reasons: [refusalText(data)] } } : {}, live);
}

// Only status values returned by inspect() or preflight are mapped. Missing results stay skipped, never become passes.
function stagesOf(checks) {
  return (Array.isArray(checks) ? checks : []).map((c) => ({
    name: c.label || c.id || "Playground check",
    result: c.status === "pass" ? "pass" : c.status === "warn" ? "pass" : c.status === "fail" ? "fail" : "skip",
    ...(c.status === "warn" ? { note: `warning: ${c.detail || c.actual || "see the playground pre-flight"}` } : c.detail || c.actual ? { note: String(c.detail || c.actual) } : {}),
  }));
}

function makeHop(n, kind, from, to, verdict, data, extra = {}, live = false) {
  const response = verdict === "error" ? errorData(data) : httpPart(data?.response ?? data);
  if (data?.status !== undefined && response?.status === undefined && typeof data.status === "number") response.status = data.status;
  return enrichHop({
    n, kind, from, to, verdict, mock: !live,
    label: data?.label || (verdict === "skip" ? `${kind} was not reached in this run.` : undefined),
    note: verdict === "skip" ? "The playground did not reach this step." : undefined,
    request: httpPart(data?.request), response,
  }, catalog, extra, { tokens: "redact" });
}

/** The exact same issue → inspect → redeem → tools/list → tools/call engine calls as the old playground buttons. */
export async function runIdJagAgent(text, { client = api, live = false, prepare } = {}) {
  const intent = matchAgentPrompt(text);
  const hops = [];
  let inspection, gate;
  const next = (kind, from, to, verdict, data, extra = {}) => {
    const hop = makeHop(hops.length + 1, kind, from, to, verdict, data, extra, live);
    hops.push(hop); return hop;
  };
  if (live) {
    try { gate = await (prepare ? prepare() : prepareLiveRun(client)); }
    catch (e) { gate = { transportError: e, checks: [{ id: "preflight", label: "Pre-flight checks ran", status: "fail", detail: refusalText(bodyOf(e)) }] }; }
    if (gate.transportError) {
      failureHop(gate.transportError, "gateway-check", "agent", "idp", next, live);
    } else if (!gate.ok) {
      next("gateway-check", "agent", "idp", "deny", { status: 409, body: { error: "preflight_failed", error_description: "The playground's pre-flight refused the exchange; no token request was sent.", checks: gate.checks } }, { stages: stagesOf(gate.checks), decision: { outcome: "DENY", by: "existing playground pre-flight", reasons: gate.checks.filter((c) => c.status === "fail").map((c) => c.detail || c.label) } });
    } else if (gate.signedIn) {
      next("sign-in", "browser", "idp", "ok", { label: "The issuer session is already signed in.", response: { body: { checks: gate.checks } } }, { stages: stagesOf(gate.checks) });
    }
  }
  try {
    if (!gate || gate.ok) {
      if (intent.id === "account") {
        const issued = (await client.post(`${API}/issue`, {})).data;
        next("token-exchange", "bff", "idp", "ok", issued);
        inspection = (await client.post(`${API}/inspect`, {})).data;
        const fail = inspection.checks?.some((c) => c.status === "fail");
        next("gateway-check", "bff", "mcp-as", fail ? "deny" : "ok", { request: { body: { header: inspection.header, claims: inspection.claims } }, response: { body: { checks: inspection.checks || [] } } }, { stages: stagesOf(inspection.checks), ...(fail && { decision: { outcome: "DENY", by: "ID-JAG inspection", reasons: inspection.checks.filter((c) => c.status === "fail").map((c) => c.label) } }) });
      } else {
        const negative = (await client.post(`${API}/negative/${intent.id}`, {})).data;
        const refused = isRefusal(negative);
        const verdict = negative.skipped ? "skip" : refused ? "deny" : "error";
        // Negative-test results carry error fields at the top level, unlike the other playground responses.
        const result = { ...negative, response: negative.response || { body: Object.fromEntries(["error", "error_description", "note", "why"].filter((key) => negative[key] != null).map((key) => [key, negative[key]])) } };
        next("gateway-check", "bff", "mcp-as", verdict, result, {
          stages: [{ name: negative.label || "Negative playground test", result: negative.skipped ? "skip" : negative.pass === true ? "pass" : "fail", ...(negative.note || negative.why ? { note: negative.note || negative.why } : {}) }],
          ...(negative.skipped || refused ? { decision: { outcome: negative.skipped ? "HOLD" : "DENY", by: "resource authorization server", reasons: [negative.error_description || negative.note || negative.why].filter(Boolean) } } : {}),
        });
      }
    }
  } catch (e) {
    failureHop(e, hops.length ? "tool-dispatched" : "token-exchange", "bff", hops.length ? "mcp" : "idp", next, live);
  }

  // A failed or skipped engine hop never supplies a successful continuation, including a stub that skipped its sign-in hop.
  const stopped = hops.some((h) => h.verdict !== "ok");
  if (!stopped) {
    let redeemed;
    try {
      redeemed = (await client.post(`${API}/redeem`, {})).data;
      const failed = redeemed.status >= 400;
      const verdict = !failed ? (redeemed.token?.claims ? "ok" : "error") : redeemed.status < 500 ? "deny" : "error";
      next("api-call", "bff", "mcp-as", verdict, redeemed, {
        before: inspection?.claims, after: redeemed.token?.claims,
        ...(verdict === "deny" && { decision: { outcome: "DENY", by: "resource authorization server", reasons: [refusalText(redeemed.response || redeemed)] } }),
      });
    } catch (e) {
      failureHop(e, "api-call", "bff", "mcp-as", next, live);
    }
    if (redeemed && redeemed.status < 400 && redeemed.token?.claims) {
      try {
        const listed = (await client.post(`${API}/call`, {})).data;
        next("tools-list", "mcp-as", "mcp", "ok", listed);
        const called = (await client.post(`${API}/call`, { tool: "get_record", arguments: { id: "prf-5d8e0c3a" } })).data;
        next("tool-dispatched", "bff", "mcp", called.result?.isError ? "error" : "ok", called);
        if (!called.result?.isError) next("agent-reply", "mcp", "agent", "ok", { response: { body: { text: called.result?.content?.map((c) => c.text).join(" ") } } });
      } catch (e) {
        const kind = hops.some((h) => h.kind === "tools-list") ? "tool-dispatched" : "tools-list";
        failureHop(e, kind, "bff", "mcp", next, live);
      }
    }
  }
  const remaining = [
    ["token-exchange", "bff", "idp"], ["api-call", "bff", "mcp-as"], ["tools-list", "mcp-as", "mcp"], ["tool-dispatched", "bff", "mcp"], ["agent-reply", "mcp", "agent"],
  ].filter(([kind]) => !hops.some((h) => h.kind === kind));
  for (const [kind, from, to] of remaining) next(kind, from, to, "skip", {});
  const last = [...hops].reverse().find((h) => h.verdict !== "skip");
  const lastRan = [...hops].reverse().find((h) => !["skip", "held", "obligation"].includes(h.verdict) || h.decision?.outcome);
  const refused = hops.some((h) => h.verdict === "deny");
  const errored = hops.some((h) => h.verdict === "error");
  const held = !refused && !errored && lastRan?.decision?.outcome === "HOLD";
  const complete = ["gateway-check", "api-call", "tools-list", "tool-dispatched", "agent-reply"].every((kind) => hops.some((h) => h.kind === kind && h.verdict === "ok"));
  const outcome = errored ? "ERROR" : refused ? "DENY" : !complete ? "HOLD" : held ? "HOLD" : "PERMIT";
  return {
    intent, hops, outcome,
    reply: outcome === "PERMIT" ? last?.response?.body?.text || "The ID-JAG flow and resource call completed."
      : outcome === "ERROR" ? `The playground could not complete the run. ${refusalText(last?.response?.body)}`
        : outcome === "HOLD" ? `The existing playground skipped this test. ${refusalText(lastRan?.response?.body)}`
          : `The existing playground refused the request. ${refusalText(lastRan?.response?.body)}`,
    decision: { outcome, text: outcome === "ERROR" ? "The playground could not complete the run; later checks are skipped. This is not an authorization refusal." : outcome === "DENY" ? "The existing engine refused the request; no tool result is claimed." : outcome === "HOLD" ? "The existing engine did not run this test; no authorization decision is claimed." : "The ID-JAG was inspected, redeemed and used for the resource call returned by the engine." },
  };
}

export const defaultAgentClient = (live) => live ? api : mockApi;
