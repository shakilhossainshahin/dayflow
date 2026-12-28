"use client";

import { Check, Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, inputCls } from "@/components/shared/bits";
import { friendlyError } from "@/lib/errors";
import { timeAgo } from "@/lib/datetime";
import { supabase } from "@/lib/supabase";
import { useNow } from "@/hooks/useNow";
import { useData } from "@/store/data";
import { toast } from "@/store/toasts";
import { cn } from "@/lib/cn";

type Key = { id: string; name: string; token_prefix: string; created_at: string; last_used_at: string | null; use_count: number; revoked_at: string | null };

function CopyBox({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11.5px] font-semibold uppercase tracking-wide text-muted">{label}</span>
      <div className="flex items-center gap-2 rounded-xl bg-black/[0.05] p-2 dark:bg-white/[0.07]">
        <code className="min-w-0 flex-1 break-all font-mono text-[11.5px]">{value}</code>
        <button type="button" aria-label={`Copy ${label}`} onClick={() => { void navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ios-blue text-white">{done ? <Check size={15} /> : <Copy size={15} />}</button>
      </div>
    </div>
  );
}

const GUIDES = [
  { id: "chatgpt", label: "ChatGPT", steps: ["Settings → Apps & Connectors → Advanced → turn on Developer mode.", "Create (or “Add custom connector”): name Dayflow, paste the Connector URL, Authentication: No authentication (the key is inside the URL).", "In a chat, pick Developer mode → Dayflow, then ask e.g. “Show overdue tasks” or “Give the Designer role a banner task due tomorrow 5pm”."] },
  { id: "claude", label: "Claude", steps: ["claude.ai → Settings → Connectors → Add custom connector.", "Name Dayflow, paste the Connector URL, leave OAuth fields empty, Add.", "Turn the Dayflow connector on in a chat (search & tools menu) and ask away. Claude Desktop/Code can also use the Server URL + Bearer header."] },
  { id: "gemini", label: "Gemini", steps: ["Gemini CLI: add to ~/.gemini/settings.json →", "\"mcpServers\": { \"dayflow\": { \"httpUrl\": \"<Server URL>\", \"headers\": { \"Authorization\": \"Bearer <key>\" } } }", "Run gemini, type /mcp to check it shows Dayflow, then ask in plain words. (The Gemini web app doesn't support custom MCP servers yet.)"] },
  { id: "other", label: "Other", steps: ["Any MCP client (Cursor, VS Code, n8n MCP client, Make, Zapier, your own agent): transport Streamable HTTP, Server URL, header Authorization: Bearer <key>.", "Or use the Connector URL alone if the client has no header option."] },
];

export function McpSection() {
  const org = useData((s) => s.org);
  const now = useNow();
  const [keys, setKeys] = useState<Key[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<{ token: string; name: string } | null>(null);
  const [guide, setGuide] = useState("chatgpt");
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const serverUrl = `${origin}/api/mcp`;

  const fetchKeys = useCallback(() => {
    if (!org) return Promise.resolve(null);
    return supabase().from("mcp_tokens")
      .select("id, name, token_prefix, created_at, last_used_at, use_count, revoked_at")
      .eq("org_id", org.id).order("created_at", { ascending: false })
      .then(({ data, error }) => (error ? null : ((data ?? []) as Key[])));
  }, [org]);
  const load = () => fetchKeys().then((k) => { if (k) setKeys(k); });
  useEffect(() => {
    let live = true;
    void fetchKeys().then((k) => { if (live && k) setKeys(k); });
    return () => { live = false; };
  }, [fetchKeys]);

  const create = async () => {
    if (!org) return;
    setBusy(true);
    const { data, error } = await supabase().rpc("create_mcp_token", { p_org: org.id, p_name: name.trim() || "AI model" });
    setBusy(false);
    if (error) return toast({ title: "Couldn't create key", description: friendlyError(error), tone: "error" });
    setFresh({ token: (data as { token: string }).token, name: name.trim() || "AI model" });
    setName("");
    void load();
  };
  const revoke = async (k: Key) => {
    if (!confirm(`Revoke “${k.name}”? Any AI model using it loses access immediately.`)) return;
    const { error } = await supabase().rpc("revoke_mcp_token", { p_id: k.id });
    if (error) return toast({ title: "Couldn't revoke", description: friendlyError(error), tone: "error" });
    toast({ title: "Key revoked" }, 1500);
    void load();
  };
  const active = keys.filter((k) => !k.revoked_at);
  const g = GUIDES.find((x) => x.id === guide)!;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12.5px] text-muted">
        Connect ChatGPT, Claude, Gemini or any MCP-capable AI so it can read and manage this workspace&apos;s tasks: list, create, reschedule, reassign, review, approve more time, invite people and pull reports.
      </p>
      <p className="flex items-start gap-1.5 rounded-xl bg-ios-green/10 px-3 py-2 text-[12px] text-ios-green">
        <ShieldCheck size={15} className="mt-px shrink-0" /> Admins only. Each key acts as the admin who made it and stops working the moment that person is no longer an admin, or the key is revoked.
      </p>

      {fresh && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-ios-blue/30 bg-ios-blue/[0.06] p-3">
          <p className="text-[13px] font-semibold">“{fresh.name}” key created — copy it now, it won&apos;t be shown again.</p>
          <CopyBox label="Connector URL (ChatGPT / Claude web)" value={`${serverUrl}/${fresh.token}`} />
          <CopyBox label="Server URL" value={serverUrl} />
          <CopyBox label="Key (Authorization: Bearer …)" value={fresh.token} />
          <p className="text-[11.5px] text-ios-red">Treat the Connector URL like a password: anyone who has it can manage your tasks.</p>
          <Button size="sm" variant="secondary" className="self-start" onClick={() => setFresh(null)}>Done, I saved it</Button>
        </div>
      )}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void create(); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name, e.g. ChatGPT" maxLength={80} className={inputCls} aria-label="Key name" />
        <Button type="submit" size="sm" disabled={busy}><Plus size={14} /> New key</Button>
      </form>

      {active.length > 0 && (
        <ul className="flex flex-col divide-y hairline rounded-2xl bg-black/[0.03] dark:bg-white/[0.04]">
          {active.map((k) => (
            <li key={k.id} className="flex items-center gap-3 px-3 py-2.5">
              <KeyRound size={16} className="shrink-0 text-ios-blue" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold">{k.name}</span>
                <span className="block truncate text-[11.5px] text-muted">{k.token_prefix}… · {k.last_used_at && now ? `used ${timeAgo(k.last_used_at, now)} · ${k.use_count} calls` : "never used"}</span>
              </span>
              <button type="button" aria-label={`Revoke ${k.name}`} onClick={() => void revoke(k)} className="grid h-8 w-8 place-items-center rounded-full text-ios-red hover:bg-ios-red/10"><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 rounded-2xl bg-black/[0.03] p-3 dark:bg-white/[0.04]">
        <span className="text-[12px] font-semibold">How to connect</span>
        <div className="flex flex-wrap gap-1.5">
          {GUIDES.map((x) => (
            <button key={x.id} type="button" onClick={() => setGuide(x.id)}
              className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", guide === x.id ? "bg-ios-blue text-white" : "bg-black/[0.06] dark:bg-white/10")}>{x.label}</button>
          ))}
        </div>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-[12.5px]">
          {g.steps.map((s) => <li key={s} className={s.startsWith("\"mcp") ? "list-none -ml-5 break-all rounded-lg bg-black/[0.05] p-2 font-mono text-[11px] dark:bg-white/[0.07]" : ""}>{s}</li>)}
        </ol>
      </div>
    </div>
  );
}
