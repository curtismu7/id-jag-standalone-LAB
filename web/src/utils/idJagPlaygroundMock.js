// Client-side fixtures for the ID-JAG playground's "Mock" mode. Same response shapes as
// server/src/idJagPlayground.js, so the page renders them unchanged. Nothing is sent.

const SPEC = "draft-ietf-oauth-identity-assertion-authz-grant";
const ID_JAG_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:id-jag";
const JWT_BEARER = "urn:ietf:params:oauth:grant-type:jwt-bearer";
const ISSUER = "https://pingfederate.example.com";
const AS_ISSUER = "https://mcp-as.example.com";
const RESOURCE = "https://mcp.example.com/mcp";
const CLIENT_ID = "agent-mcp-client";
const SCOPE = "openid mcp:read mcp:write";
// xaa.dev's IdenX (Okta's free XAA playground): a sample of the ID-JAG it issues, so that path trains offline.
const IDENX = { name: "xaa.dev IdenX (sample)", issuer: "https://idp.xaa.dev", jwks: "https://idp.xaa.dev/jwks" };
const PF = { name: "PingFederate", issuer: ISSUER, jwks: `${ISSUER}/pf/JWKS` };

export const MOCK_CONFIG = {
  mode: "mock",
  provider: "pingfederate",
  enabled: true,
  signedIn: true,
  idp: { name: "PingFederate (sample)", issuer: ISSUER, tokenEndpoint: `${ISSUER}/as/token.oauth2`, jwksUrl: `${ISSUER}/pf/JWKS`, exchangeClientId: "agent-exchange-client" },
  resourceAs: { name: "MCP authorization server (sample)", issuer: AS_ISSUER, tokenEndpoint: `${AS_ISSUER}/token`, clientId: CLIENT_ID },
  request: { audience: AS_ISSUER, resource: RESOURCE, scope: SCOPE },
  publicEndpoints: {
    "resource-as": { issuer: AS_ISSUER, tokenEndpoint: `${AS_ISSUER}/token` },
    pingfederate: { issuer: "https://pingfederate.local.example.com", tokenEndpoint: "https://pingfederate.local.example.com/as/token.oauth2" },
  },
  xaa: { available: true, reason: null, signedIn: true, user: "alice@example.com (sample)" },
};

// What the resource AS's own record would show after the mock redeem; the page marks it as a sample.
export const MOCK_AS_RECORD = { available: true, recent: [], entry: { at: new Date().toISOString(), decision: "accepted", iss: ISSUER, client_id: CLIENT_ID, sub: "u***…", aud: RESOURCE, scope: SCOPE, jti: "b3f1c6e2…" } };

// Trusted-IdP registry: one sample entry, edited in memory for this page load.
const SAMPLE_IDP = { id: "partner-okta", name: "Partner Okta (sample)", issuer: "https://partner.okta.example.com", jwksUrl: "https://partner.okta.example.com/oauth2/v1/keys", idJagClientId: "partner-agent", clientId: "id-jag-playground", pfClientId: "id-jag-redeemer", scopes: "mcp:read", targets: ["resource-as", "pingfederate"], enabled: true };
let trustedIdps = [SAMPLE_IDP];

function trusted(method, path, body) {
  const id = decodeURIComponent(path.split("/")[2] || "");
  if (method === "get") return { idps: trustedIdps, canManage: true };
  if (method === "post") { trustedIdps = [...trustedIdps, { ...body }]; return body; }
  if (method === "put") { trustedIdps = trustedIdps.map((e) => (e.id === id ? { ...body, id } : e)); return body; }
  trustedIdps = trustedIdps.filter((e) => e.id !== id);
  return null;
}

const NEGATIVE_TESTS = [
  { id: "replay", label: "Replay a redeemed ID-JAG", expect: "invalid_grant", why: "The resource AS enforces single-use jti (a hardening beyond the draft, which lets clients resubmit).", error: "invalid_grant", error_description: "Assertion jti has already been used" },
  { id: "bad-signature", label: "Tampered signature", expect: "invalid_grant", why: "RFC 7523 §3: the AS MUST verify the signature.", error: "invalid_grant", error_description: "Assertion signature is invalid" },
  { id: "client-mismatch", label: "Redeemed by a different client", expect: "invalid_grant or invalid_client", why: `${SPEC} §4.4.1: client_id MUST identify the authenticating client.`, error: "invalid_client", error_description: "client_id does not match the assertion" },
  { id: "scope-not-granted", label: "Ask for a scope the IdP did not grant", expect: "invalid_scope", why: `${SPEC} §4.4.1: the AS grants at most what the ID-JAG grants.`, error: "invalid_scope", error_description: "Requested scope exceeds the ID-JAG grant" },
];

const TOOLS = [
  { name: "search_records", description: "Search records the signed-in user can see.", inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string", description: "Free-text search" }, limit: { type: "integer", description: "Max results" } } } },
  { name: "get_record", description: "Fetch one record by id.", inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" }, include_history: { type: "boolean" } } } },
  { name: "create_note", description: "Attach a note to a record.", inputSchema: { type: "object", required: ["record_id", "text"], properties: { record_id: { type: "string" }, text: { type: "string" }, visibility: { type: "string", enum: ["private", "team"] } } } },
];

// The SAML assertion the real server would sign for the signed-in user, as the browser sees it (secrets redacted).
const SAML_SUBJECT = "jordan@example.com";
const SAML_ASSERTION = {
  issuer: "https://app.example.com/saml", nameId: SAML_SUBJECT, nameIdFormat: "urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress", audience: "idJagKitSamlAud",
  issueInstant: "2026-10-19T10:00:00Z", notBefore: "2026-10-19T09:59:00Z", notOnOrAfter: "2026-10-19T10:05:00Z",
  signature: { algorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256", canonicalization: "http://www.w3.org/2001/10/xml-exc-c14n#", certSha1: "AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01" },
  xml: [
    '<saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_sample" Version="2.0" IssueInstant="2026-10-19T10:00:00Z">',
    "  <saml:Issuer>https://app.example.com/saml</saml:Issuer>",
    "  <ds:Signature>",
    "    <ds:DigestValue>[…]</ds:DigestValue>",
    "    <ds:SignatureValue>[…]</ds:SignatureValue>",
    "    <ds:KeyInfo><ds:X509Data><ds:X509Certificate>[…]</ds:X509Certificate></ds:X509Data></ds:KeyInfo>",
    "  </ds:Signature>",
    `  <saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">${SAML_SUBJECT}</saml:NameID></saml:Subject>`,
    '  <saml:Conditions NotBefore="2026-10-19T09:59:00Z" NotOnOrAfter="2026-10-19T10:05:00Z"><saml:AudienceRestriction><saml:Audience>idJagKitSamlAud</saml:Audience></saml:AudienceRestriction></saml:Conditions>',
    "</saml:Assertion>",
  ].join("\n"),
};

const scopeList = (s) => String(s || "").split(/\s+/).filter(Boolean);
const now = () => Math.floor(Date.now() / 1000);

function idJag(idp = PF) {
  const iat = now();
  return {
    header: { typ: "oauth-id-jag+jwt", alg: "RS256", kid: idp === PF ? "pf-signing-2026" : "idenx-sample" },
    claims: { iss: idp.issuer, sub: "user.0042", aud: AS_ISSUER, client_id: CLIENT_ID, jti: "b3f1c6e2-7a4d-4c1e-9f2a-5d8e0c3a1b77", iat, exp: iat + 300, resource: RESOURCE, scope: SCOPE },
  };
}

function inspect(idp = PF) {
  const { header: h, claims: c } = idJag(idp);
  const checks = [];
  const add = (id, label, expected, actual, cite) => checks.push({ id, label, status: "pass", expected, actual, cite });
  add("typ", "Header typ", "oauth-id-jag+jwt", h.typ, `${SPEC} §3.1 (MUST)`);
  add("alg", "Signed, not alg:none", "RS256 (or another asymmetric alg)", h.alg, "RFC 8725 §3.1");
  for (const k of ["iss", "sub", "aud", "client_id", "jti", "exp", "iat"]) add(`claim-${k}`, `Required claim ${k}`, "present", c[k], `${SPEC} §3.1 (REQUIRED)`);
  add("iss", `Issuer is ${idp.name}`, idp.issuer, c.iss, "RFC 7523 §3");
  add("aud", "Audience is the resource AS issuer (single value)", AS_ISSUER, c.aud, `${SPEC} §4.4.1 (MUST)`);
  add("client_id", "client_id is the client at the resource AS", CLIENT_ID, c.client_id, `${SPEC} §4.4.1: client_id MUST identify the client authenticating at the resource AS (the IdP maps it)`);
  add("resource", "Resource is the requested MCP resource", RESOURCE, c.resource, "RFC 8707 / MCP profile");
  add("exp", "Not expired", `> ${c.iat}`, c.exp, "RFC 7519 §4.1.4");
  add("lifetime", "Short-lived (5 minutes or less)", "<= 300 s", `${c.exp - c.iat} s`, "Okta / Auth0 / WorkOS issue 300 s ID-JAGs");
  add("scope", "Scope names MCP permissions, not just login scopes", "the MCP scopes the IdP grants for this server", c.scope, `${SPEC} §4.3: the IdP reflects the granted scope; OIDC-only scope grants nothing at the MCP server`);
  add("signature", `Signature verifies against ${idp.name} JWKS`, `valid against ${idp.jwks}`, "valid", "RFC 7523 §3 item 9");
  return { header: h, claims: c, checks };
}

function redeem(scope) {
  const granted = scopeList(SCOPE);
  const asked = scope ? scopeList(scope) : granted;
  const scopes = asked.filter((x) => granted.includes(x));
  const request = { endpoint: `POST ${AS_ISSUER}/token`, body: { grant_type: JWT_BEARER, assertion: "[the ID-JAG]", client_id: CLIENT_ID, resource: RESOURCE, scope: scope || undefined } };
  if (!scopes.length) {
    return { request, status: 400, response: { error: "invalid_scope", error_description: "None of the requested scopes are in the ID-JAG" }, token: null };
  }
  const iat = now();
  return {
    request, status: 200,
    response: { access_token: "[access token, kept server-side]", token_type: "Bearer", expires_in: 3600, scope: scopes.join(" ") },
    token: { header: { typ: "at+jwt", alg: "RS256", kid: "as-signing-1" }, claims: { iss: AS_ISSUER, sub: "user.0042", aud: RESOURCE, client_id: CLIENT_ID, scope: scopes.join(" "), iat, exp: iat + 3600, jti: "8c2d4e1f-0b3a-4f6e-a1d2-9e7c5b3a2f10" } },
  };
}

function call(body) {
  const gw = { endpoint: `POST ${RESOURCE}`, authorization: "Bearer [access token]" };
  if (!body?.tool) return { request: { ...gw, body: { jsonrpc: "2.0", method: "tools/list" } }, tools: TOOLS, deniedTools: ["delete_record (needs mcp:admin)"] };
  const args = body.arguments || {};
  return {
    request: { ...gw, body: { jsonrpc: "2.0", method: "tools/call", params: { name: body.tool, arguments: args } } },
    result: { content: [{ type: "text", text: `Sample result from ${body.tool}` }], structuredContent: { ok: true, tool: body.tool, echo: args }, isError: false },
  };
}

/** The resource server's protected page: accepted with the access token, refused without one or with the ID-JAG. */
function resource(variant) {
  const url = new URL("/protected/profile", RESOURCE).toString();
  const authorization = { token: "Bearer [access token]", "no-token": "none", "id-jag": "Bearer [the ID-JAG]" }[variant];
  const request = { method: "GET", url, authorization };
  const pass = (check, detail) => ({ check, ok: true, detail });
  if (variant === "no-token") {
    return { request, status: 401, wwwAuthenticate: `Bearer resource_metadata="${new URL(RESOURCE).origin}/.well-known/oauth-protected-resource"`,
      body: { resource: url, error: "invalid_request", error_description: "No Authorization: Bearer header.", verified: [{ check: "bearer", ok: false, detail: "No Authorization: Bearer header." }] } };
  }
  if (variant === "id-jag") {
    const detail = "This is an ID-JAG (typ oauth-id-jag+jwt): a grant for the authorization server to redeem, never an access token for a resource.";
    return { request, status: 401, wwwAuthenticate: 'Bearer error="invalid_token"',
      body: { resource: url, error: "invalid_token", error_description: detail, verified: [pass("bearer", "Authorization: Bearer present."), { check: "token type", ok: false, detail }] } };
  }
  return { request, status: 200, wwwAuthenticate: null, body: {
    resource: url,
    verified: [pass("bearer", "Authorization: Bearer present."), pass("token type", "JWT access token (typ at+jwt), not an ID-JAG."),
      pass("signature", "Verified against the authorization server's keys."), pass("expiry", "3599 s left."),
      pass("issuer", `iss ${AS_ISSUER} is trusted.`), pass("audience", `aud "${RESOURCE}" is this resource server.`), pass("scope", "Has read.")],
    principal: { sub: "user.0042", client_id: CLIENT_ID, scope: "mcp:read mcp:write" },
    data: { subject: "user.0042", profileId: "prf-5d8e0c3a", status: "active", servedBy: "MCP resource server (sample)", servedAt: new Date().toISOString() },
  } };
}

function route(method, url, body) {
  const path = url.replace(/^.*\/api\/id-jag-playground/, "");
  if (method === "get" && path === "/config") return MOCK_CONFIG;
  if (path === "/trusted-idps" || path.startsWith("/trusted-idps/")) return trusted(method, path, body);
  if (method === "get" && path === "/negative") return NEGATIVE_TESTS.map(({ error, error_description, ...t }) => t);
  if (method === "get" && path === "/backends") {
    return { backends: [
      { id: "idp", label: MOCK_CONFIG.idp.name, url: `${MOCK_CONFIG.idp.issuer}/.well-known/openid-configuration`, state: "up", ms: 42, detail: "42 ms (sample)" },
      { id: "resource-as", label: MOCK_CONFIG.resourceAs.name, url: `${MOCK_CONFIG.resourceAs.issuer}/.well-known/oauth-authorization-server`, state: "up", ms: 18, detail: "18 ms (sample)" },
      { id: "mcp", label: "MCP server", url: `${new URL(RESOURCE).origin}/.well-known/oauth-protected-resource`, state: "up", ms: 21, detail: "21 ms (sample)" },
    ] };
  }
  if (path === "/issue") {
    const s = MOCK_CONFIG.request;
    // SAML: PingFederate takes the signed assertion as the subject_token and answers with the ID-JAG in one exchange.
    const saml = body?.protocol === "saml";
    const token = idJag();
    if (saml) token.claims.sub = SAML_SUBJECT;
    return {
      ...(saml ? { assertion: SAML_ASSERTION } : {}),
      request: { endpoint: `POST ${MOCK_CONFIG.idp.tokenEndpoint}`, body: { grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", requested_token_type: ID_JAG_TOKEN_TYPE, subject_token: saml ? "[the signed SAML assertion, base64url, kept server-side]" : "[your session token, never sent to the browser]", subject_token_type: saml ? "urn:ietf:params:oauth:token-type:saml2" : "urn:ietf:params:oauth:token-type:refresh_token", audience: s.audience, resource: s.resource, scope: s.scope, client_id: MOCK_CONFIG.idp.exchangeClientId } },
      response: { issued_token_type: ID_JAG_TOKEN_TYPE, token_type: "N_A", access_token: "[the ID-JAG, kept server-side]" },
      token,
    };
  }
  if (path === "/revoke") {
    const s = MOCK_CONFIG.request;
    const exchange = { endpoint: `POST ${MOCK_CONFIG.idp.tokenEndpoint}`, body: { grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", requested_token_type: ID_JAG_TOKEN_TYPE, subject_token: "[your session token, never sent to the browser]", subject_token_type: "urn:ietf:params:oauth:token-type:refresh_token", audience: s.audience, resource: s.resource, scope: s.scope, client_id: MOCK_CONFIG.idp.exchangeClientId } };
    return {
      control: { request: exchange, status: 200, error: null },
      revoke: { request: { endpoint: `POST ${MOCK_CONFIG.idp.issuer}/as/revoke_token.oauth2`, body: { token: "[your session token, never sent to the browser]", token_type_hint: "refresh_token", client_id: MOCK_CONFIG.idp.exchangeClientId } }, status: 200 },
      retry: { request: { endpoint: `POST ${MOCK_CONFIG.idp.tokenEndpoint}`, body: { grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", requested_token_type: ID_JAG_TOKEN_TYPE, subject_token: "[your session token, never sent to the browser]", subject_token_type: "urn:ietf:params:oauth:token-type:refresh_token", audience: s.audience, resource: s.resource, scope: s.scope, client_id: MOCK_CONFIG.idp.exchangeClientId } },
        status: 400, error: "invalid_request", error_description: "Invalid subject token: the refresh token was revoked (sample)." },
      proved: true,
    };
  }
  if (path === "/inspect") return inspect();
  if (path === "/xaa/id-jag") {
    const s = MOCK_CONFIG.request;
    return {
      ...inspect(IDENX), trusted: true, idp: { id: "xaa-dev", name: IDENX.name },
      request: { endpoint: `POST ${IDENX.issuer}/token`, body: { grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", requested_token_type: ID_JAG_TOKEN_TYPE, subject_token: "[your IdenX refresh token, kept server-side]", subject_token_type: "urn:ietf:params:oauth:token-type:refresh_token", audience: s.audience, resource: s.resource, scope: "read", client_id: "playground-at-idenx" } },
      response: { issued_token_type: ID_JAG_TOKEN_TYPE, token_type: "N_A", access_token: "[the ID-JAG, kept server-side]" },
      token: idJag(IDENX),
    };
  }
  if (path === "/restart") return { ok: true };
  if (path === "/redeem") return redeem(body?.scope);
  if (path === "/call") return call(body);
  if (path === "/resource") return resource(body?.variant);
  const neg = NEGATIVE_TESTS.find((t) => path === `/negative/${t.id}`);
  if (neg) return { ...neg, pass: true, status: 400 };
  throw new Error(`Mock has no ${method.toUpperCase()} ${path}`);
}

/** Axios-shaped stand-in: resolves { data } after a short simulated delay. */
const reply = (method) => (url, body, { signal } = {}) => new Promise((ok, fail) => {
  const abort = () => fail(signal.reason || new DOMException("The playground run was started over.", "AbortError"));
  if (signal?.aborted) return abort();
  signal?.addEventListener("abort", abort, { once: true });
  setTimeout(() => {
    signal?.removeEventListener("abort", abort);
    try { ok({ data: route(method, url, body) }); } catch (e) { fail(e); }
  }, 300);
});
export const mockApi = { get: reply("get"), post: reply("post"), put: reply("put"), delete: reply("delete") };
