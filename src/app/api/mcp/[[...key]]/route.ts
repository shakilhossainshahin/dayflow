import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabaseConfig";
import { TOOLS } from "@/lib/mcp/tools";

/**
 * Dayflow MCP server — Streamable HTTP transport, stateless JSON responses.
 * Auth: an admin-only Dayflow MCP key, sent either as `Authorization: Bearer dfmcp_…`
 * or as the last path segment (/api/mcp/dfmcp_…) for clients that only accept a URL
 * (ChatGPT / Claude custom connectors). The key is checked in the database on EVERY call,
 * together with the owner's *current* admin status.
 */

const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const INSTRUCTIONS =
  "Dayflow is a team task scheduler. Call workspace_overview first to learn roles, members, timezone and the current time. " +
  "Write deadlines as ISO 8601 with the workspace timezone offset. Confirm with the user before creating, changing or deleting tasks or members.";

type RpcReq = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS, DELETE",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Accept",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS } });

function tokenFrom(req: Request, key?: string[]) {
  const h = req.headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(.+)$/i.exec(h)?.[1]?.trim();
  if (bearer?.startsWith("dfmcp_")) return bearer;
  const seg = key?.[key.length - 1];
  return seg?.startsWith("dfmcp_") ? seg : null;
}

async function callDb(token: string, tool: string, args: unknown) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/mcp_call`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_token: token, p_tool: tool, p_args: args ?? {} }),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    try { msg = JSON.parse(text).message ?? text; } catch { /* keep raw */ }
    return { ok: false as const, msg };
  }
  return { ok: true as const, data: text ? JSON.parse(text) : null };
}

async function handle(m: RpcReq, token: string) {
  const id = m.id ?? null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
  switch (m.method) {
    case "initialize": {
      const asked = String(m.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "dayflow", title: "Dayflow team tasks", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools: TOOLS });
    case "resources/list": return ok({ resources: [] });
    case "prompts/list": return ok({ prompts: [] });
    case "tools/call": {
      const name = String(m.params?.name ?? "");
      if (!TOOLS.some((t) => t.name === name)) return err(-32602, `Unknown tool: ${name}`);
      const r = await callDb(token, name, m.params?.arguments ?? {});
      if (!r.ok) {
        if (/UNAUTHORIZED|FORBIDDEN: this key/.test(r.msg)) return err(-32001, r.msg);
        return ok({ content: [{ type: "text", text: `Error: ${r.msg}` }], isError: true });
      }
      return ok({ content: [{ type: "text", text: JSON.stringify(r.data, null, 2) }], structuredContent: Array.isArray(r.data) ? { items: r.data } : r.data });
    }
    default: return err(-32601, `Method not found: ${m.method}`);
  }
}

type Ctx = { params: Promise<{ key?: string[] }> };

export async function POST(req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  const token = tokenFrom(req, key);
  if (!token) {
    return new Response(JSON.stringify({ error: "Missing Dayflow MCP key. Create one in Dayflow → Settings → AI model access (admins only)." }), {
      status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": 'Bearer realm="dayflow"', ...CORS },
    });
  }
  let body: RpcReq | RpcReq[];
  try { body = await req.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  const batch = Array.isArray(body);
  const msgs = (batch ? body : [body]) as RpcReq[];
  // Reject a bad key up front, so clients show an auth error instead of an empty tool list.
  if (msgs.some((x) => x.method === "initialize" || x.method === "tools/list")) {
    const probe = await callDb(token, "list_members", {});
    if (!probe.ok && /UNAUTHORIZED|FORBIDDEN/.test(probe.msg)) return json({ error: probe.msg }, 401);
  }
  const out = [];
  for (const x of msgs) {
    if (x.id === undefined || x.id === null) continue; // notifications need no reply
    out.push(await handle(x, token));
  }
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return json(batch ? out : out[0]);
}

export async function GET() {
  return new Response(JSON.stringify({ name: "Dayflow MCP server", transport: "streamable-http", usage: "POST JSON-RPC here with your Dayflow MCP key" }), {
    status: 405, headers: { "Content-Type": "application/json", Allow: "POST, OPTIONS", ...CORS },
  });
}

export async function DELETE() { return new Response(null, { status: 204, headers: CORS }); }
export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
