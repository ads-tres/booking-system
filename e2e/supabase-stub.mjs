// A small stand-in for Supabase, so the end-to-end tests need no account and no internet.
// It runs the real migrations, so the security rules and create_booking() are the real
// ones. Only the web layer (login and the REST API) is imitated, and only the parts this
// app uses. Data lives in memory and is gone when the server stops.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { createLocalDb } from "../supabase/tests/local-db.mjs";

const PORT = Number(process.env.PORT ?? 54329);

// Send dates as plain text, like Supabase does.
const db = await createLocalDb({ parsers: { 1082: (value) => value } });

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

/** @type {Map<string, { id: string, password: string }>} */
const accounts = new Map();

// The reset emails, newest last. Each holds both kinds of link Supabase can send.
/** @type {{ email: string, redirect_to: string, token_hash: string, code: string, challenge: string, used: boolean }[]} */
const mails = [];

function openMail(find) {
  const mail = mails.find((m) => !m.used && find(m));
  if (mail) mail.used = true;
  return mail && [200, session(accounts.get(mail.email).id, mail.email)];
}

// Logins that were ended from another device.
/** @type {Map<string, { user: string, ended: boolean }>} */
const logins = new Map();

const base64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

const publicUser = (id, email) => ({
  id,
  email,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
});

function session(id, email) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const session_id = randomUUID();
  logins.set(session_id, { user: id, ended: false });
  return {
    // Not signed: this server only reads the user id back out.
    access_token: `${base64({ alg: "none" })}.${base64({ sub: id, email, session_id, exp: expires_at })}.test`,
    refresh_token: randomUUID(),
    token_type: "bearer",
    expires_in: 3600,
    expires_at,
    user: publicUser(id, email),
  };
}

// The user in the request's token, or null for visitors (the anon key is not a token).
function caller(req) {
  const parts = (req.headers.authorization ?? "").split(".");
  if (parts.length !== 3) return null;
  const { sub, email, session_id } = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  return { id: sub, email, session_id };
}

async function auth(req, url, body) {
  const path = url.pathname.slice("/auth/v1".length);
  if (path === "/signup") {
    if (accounts.has(body.email)) return [422, { code: "user_already_exists", message: "exists" }];
    const id = randomUUID();
    accounts.set(body.email, { id, password: body.password });
    await db.query("insert into auth.users values ($1)", [id]);
    return [200, session(id, body.email)];
  }
  if (path === "/recover") {
    // Like Supabase: the answer is the same when there is no such account.
    if (!accounts.has(body.email)) return [200, {}];
    if (mode.noEmail) return [400, { code: "email_address_not_authorized", message: "not authorized" }];
    mails.push({
      email: body.email,
      redirect_to: url.searchParams.get("redirect_to"),
      token_hash: `pkce_${randomBytes(28).toString("hex")}`,
      code: randomUUID(),
      challenge: body.code_challenge,
      used: false,
    });
    return [200, {}];
  }
  if (path === "/verify" && body.type === "recovery") {
    return openMail((m) => m.token_hash === body.token_hash) ?? [403, { code: "otp_expired", message: "expired" }];
  }
  if (path === "/token" && url.searchParams.get("grant_type") === "pkce") {
    // Only the browser that asked for the email knows the verifier.
    const challenge = createHash("sha256").update(body.code_verifier).digest("base64url");
    return (
      openMail((m) => m.code === body.auth_code && m.challenge === challenge) ??
      [400, { code: "bad_code_verifier", message: "wrong browser" }]
    );
  }
  if (path === "/token") {
    const account = accounts.get(body.email);
    if (!account || account.password !== body.password) {
      return [400, { code: "invalid_credentials", message: "Invalid login credentials" }];
    }
    return [200, session(account.id, body.email)];
  }
  if (path === "/user") {
    const user = caller(req);
    if (!user) return [401, { code: "no_authorization", message: "no" }];
    if (logins.get(user.session_id).ended) return [403, { code: "session_not_found", message: "ended" }];
    if (req.method === "PUT") {
      const account = accounts.get(user.email);
      if (body.password === "password123") return [422, { code: "weak_password", message: "weak" }];
      if (body.password === account.password) return [422, { code: "same_password", message: "same" }];
      account.password = body.password;
    }
    return [200, publicUser(user.id, user.email)];
  }
  if (path === "/logout") {
    const user = caller(req);
    if (url.searchParams.get("scope") === "others") {
      for (const [id, login] of logins) {
        if (login.user === user.id && id !== user.session_id) login.ended = true;
      }
    }
    return [204, null];
  }
  return [404, { message: `Not imitated: ${path}` }];
}

// ---------------------------------------------------------------------------
// REST API
// ---------------------------------------------------------------------------

const OPERATORS = { eq: "=", gte: ">=", lte: "<=", lt: "<" };
const name = (value) => `"${value.replace(/[^a-z_]/g, "")}"`;
const names = (value) => value.split(",").map(name).join(", ");

// Turns a request into one SQL statement and its values.
function toSql(method, url, body) {
  const table = name(url.pathname.split("/").pop());
  const values = [];
  const value = (v) => `$${values.push(v)}`;
  const params = url.searchParams;
  const columns = params.has("select") ? names(params.get("select")) : "*";

  const conditions = [];
  for (const [key, filter] of params) {
    if (["select", "order", "limit", "on_conflict", "columns"].includes(key)) continue;
    const dot = filter.indexOf(".");
    const operator = OPERATORS[filter.slice(0, dot)];
    if (!operator) throw new Error(`Not imitated: ${key}=${filter}`);
    conditions.push(`${name(key)} ${operator} ${value(filter.slice(dot + 1))}`);
  }
  const where = conditions.length ? ` where ${conditions.join(" and ")}` : "";
  const returning = params.has("select") ? ` returning ${columns}` : "";

  if (method === "POST") {
    const rows = [body].flat();
    const keys = Object.keys(rows[0]);
    const tuples = rows.map((row) => `(${keys.map((k) => value(row[k])).join(", ")})`);
    let sql = `insert into ${table} (${keys.map(name).join(", ")}) values ${tuples.join(", ")}`;
    if (params.has("on_conflict")) {
      const updates = keys.map((k) => `${name(k)} = excluded.${name(k)}`).join(", ");
      sql += ` on conflict (${names(params.get("on_conflict"))}) do update set ${updates}`;
    }
    return [sql + returning, values];
  }
  if (method === "PATCH") {
    const updates = Object.keys(body).map((k) => `${name(k)} = ${value(body[k])}`);
    return [`update ${table} set ${updates.join(", ")}${where}${returning}`, values];
  }
  if (method === "DELETE") return [`delete from ${table}${where}${returning}`, values];

  const order = (params.get("order") ?? "")
    .split(",")
    .filter(Boolean)
    .map((part) => `${name(part.split(".")[0])} ${part.includes("desc") ? "desc" : "asc"}`);
  const orderBy = order.length ? ` order by ${order.join(", ")}` : "";
  const limit = params.has("limit") ? ` limit ${Number(params.get("limit"))}` : "";
  return [`select ${columns} from ${table}${where}${orderBy}${limit}`, values];
}

async function rest(req, url, body) {
  const user = caller(req);
  try {
    // A transaction per request, so requests at the same time can't mix up their roles.
    const rows = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user?.id ?? ""]);
      await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
      if (url.pathname.startsWith("/rest/v1/rpc/")) {
        const keys = Object.keys(body);
        const args = keys.map((k, i) => `${name(k)} => $${i + 1}`).join(", ");
        const fn = name(url.pathname.split("/").pop());
        const result = await tx.query(`select * from public.${fn}(${args})`, Object.values(body));
        // Functions that return one value answer with just that value.
        const scalar = ["create_booking", "link_telegram"].find((f) => fn === `"${f}"`);
        return scalar ? result.rows[0][scalar] : result.rows;
      }
      return (await tx.query(...toSql(req.method, url, body))).rows;
    });

    if (!(req.headers.accept ?? "").includes("vnd.pgrst.object")) return [200, rows];
    if (rows.length === 1) return [200, rows[0]];
    return [406, { code: "PGRST116", message: "Not one row", details: `The result contains ${rows.length} rows` }];
  } catch (e) {
    return [e.code === "23505" ? 409 : 400, { code: e.code, message: e.message }];
  }
}

// ---------------------------------------------------------------------------
// Telegram: remembers what the app asks the bot to do
// ---------------------------------------------------------------------------

let telegram = { calls: [], blocked: false };

function bot(method, body) {
  telegram.calls.push({ method, ...body });
  if (method === "getMe") return [200, { ok: true, result: { username: "qetero_test_bot" } }];
  if (method === "sendMessage" && telegram.blocked) {
    return [403, { ok: false, description: "Forbidden: bot was blocked by the user" }];
  }
  return [200, { ok: true, result: true }];
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

// Set by the tests: { down: true } imitates an outage, { delay: 2000 } a slow connection.
let mode = { down: false, delay: 0, noEmail: false };

const server = http.createServer(async (req, res) => {
  let text = "";
  for await (const chunk of req) text += chunk;
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const send = (status, data, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(req.method === "HEAD" || data === null ? undefined : JSON.stringify(data));
  };

  // Only for the tests.
  if (url.pathname === "/test/ready") return send(200, true);
  if (url.pathname === "/test/mode") return send(200, (mode = { down: false, delay: 0, noEmail: false, ...JSON.parse(text) }));
  if (url.pathname === "/test/mails") return send(200, mails);
  if (url.pathname === "/test/telegram") {
    const change = JSON.parse(text);
    if (change.calls) telegram = { blocked: false, ...change };
    return send(200, telegram.calls);
  }
  if (url.pathname.startsWith("/telegram/")) {
    return send(...bot(url.pathname.split("/").pop(), text ? JSON.parse(text) : {}));
  }
  if (url.pathname === "/test/sql") {
    const { sql, values } = JSON.parse(text);
    try {
      return send(200, (await db.query(sql, values)).rows);
    } catch (e) {
      return send(400, { message: e.message });
    }
  }

  if (mode.delay) await new Promise((resolve) => setTimeout(resolve, mode.delay));
  if (mode.down) return send(503, { message: "Service unavailable" });

  const body = text ? JSON.parse(text) : {};
  if (url.pathname.startsWith("/auth/v1/")) {
    // With this header the app reads the error codes, as with the real Supabase.
    return send(...(await auth(req, url, body)), { "x-supabase-api-version": "2024-01-01" });
  }
  const [status, data] = await rest(req, url, body);
  const count = Array.isArray(data) ? data.length : 0;
  send(status, data, { "content-range": `0-${count}/${count}` });
});

server.listen(PORT, () => console.log(`Supabase stand-in on http://localhost:${PORT}`));
