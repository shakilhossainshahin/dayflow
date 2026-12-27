"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import { createId } from "@/lib/id";
import type {
  Access, AppNotification, ExtensionRequest, Invite, Member, Organization, Profile, Role, Submission,
  SubmissionFile, Task, TaskEvent, Webhook,
} from "@/types/db";
import { toast } from "./toasts";

type Row = { id: string };
const upsert = <T extends Row>(list: T[], row: T) => {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [row, ...list];
  const next = list.slice();
  next[i] = row;
  return next;
};
const remove = <T extends Row>(list: T[], id: string) => list.filter((x) => x.id !== id);

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  role_id?: string | null;
  assignee_id?: string | null;
  is_personal?: boolean;
  priority?: Task["priority"];
  due_at?: string | null;
  planned_start?: string | null;
  planned_end?: string | null;
  requires_review?: boolean;
  reminder_minutes?: number;
  is_template?: boolean;
  recurrence?: Task["recurrence"];
  recurrence_until?: string | null;
  due_time?: string | null;
  plan_start_time?: string | null;
  plan_end_time?: string | null;
  instance_date?: string | null;
}

export interface SubmitInput {
  note: string;
  links: string[];
  files: File[];
  lateCategory?: string;
  lateReason?: string;
}

interface DataState {
  orgId: string | null;
  userId: string | null;
  loading: boolean;
  org: Organization | null;
  roles: Role[];
  members: Member[];
  profiles: Record<string, Profile>;
  tasks: Task[];
  submissions: Submission[];
  extensions: ExtensionRequest[];
  notifications: AppNotification[];
  invites: Invite[];
  webhooks: Webhook[];

  load: (orgId: string, userId: string, access: Access) => Promise<void>;
  subscribe: () => () => void;
  reset: () => void;
  refreshTasks: () => Promise<void>;
  refreshTask: (id: string) => Promise<void>;
  refreshTeam: () => Promise<void>;

  createTask: (input: TaskInput) => Promise<Task>;
  updateTask: (id: string, patch: Partial<TaskInput> & { status?: Task["status"] }) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  claim: (id: string) => Promise<void>;
  start: (id: string) => Promise<void>;
  submit: (id: string, input: SubmitInput) => Promise<void>;
  completePersonal: (id: string, done: boolean) => Promise<void>;
  review: (submissionId: string, approve: boolean, note?: string, newDue?: string | null) => Promise<void>;
  requestExtension: (taskId: string, newDue: string, reason: string) => Promise<void>;
  decideExtension: (id: string, approve: boolean, note?: string) => Promise<void>;
  plan: (id: string, start: string | null, end: string | null) => Promise<void>;
  fetchEvents: (taskId: string) => Promise<TaskEvent[]>;
  fileUrl: (path: string) => Promise<string | null>;
  markRead: (ids?: string[]) => Promise<void>;

  saveRole: (role: Partial<Role> & { name: string }) => Promise<void>;
  deleteRole: (id: string) => Promise<void>;
  updateMember: (userId: string, patch: { access?: Access; roleId?: string | null; active?: boolean }) => Promise<void>;
  createInvite: (input: { role_id: string | null; access: Access; max_uses: number | null; days: number; email?: string }) => Promise<Invite>;
  revokeInvite: (id: string) => Promise<void>;
  updateOrg: (patch: Partial<Pick<Organization, "name" | "timezone" | "work_days">>) => Promise<void>;
  saveWebhook: (w: Partial<Webhook> & { url: string }) => Promise<void>;
  deleteWebhook: (id: string) => Promise<void>;
  testWebhook: (id: string) => Promise<void>;
  webhookStatus: () => Promise<Record<string, { status_code: number | null; error: string | null; last_called_at: string | null }>>;
}

const empty = {
  orgId: null, userId: null, loading: false, org: null, roles: [], members: [], profiles: {}, tasks: [],
  submissions: [], extensions: [], notifications: [], invites: [], webhooks: [],
};

let channel: RealtimeChannel | null = null;
let accessLevel: Access = "member";

function systemNotify(title: string, body: string, tag: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  navigator.serviceWorker?.getRegistration()
    .then((reg) => {
      if (reg) return reg.showNotification(title, { body, tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" });
      new Notification(title, { body, tag, icon: "/icons/icon-192.png" });
    })
    .catch(() => {});
}

export const useData = create<DataState>()((set, get) => {
  const sb = () => supabase();
  const org = () => {
    const id = get().orgId;
    if (!id) throw new Error("No workspace selected.");
    return id;
  };
  const rpc = async (fn: string, args: Record<string, unknown>) => check(await sb().rpc(fn, args));

  const loadTasks = async (orgId: string) => {
    const since = new Date(Date.now() - 60 * 86400000).toISOString();
    return check(
      await sb().from("tasks").select("*").eq("org_id", orgId)
        .or(`status.neq.approved,completed_at.gte.${since},is_template.eq.true`)
        .order("due_at", { ascending: true, nullsFirst: false }).limit(2000),
    ) as Task[];
  };

  const loadTeam = async (orgId: string) => {
    const [o, roles, members] = await Promise.all([
      sb().from("organizations").select("*").eq("id", orgId).single(),
      sb().from("roles").select("*").eq("org_id", orgId).order("name"),
      sb().from("org_members").select("*").eq("org_id", orgId),
    ]);
    const memberRows = check(members) as Member[];
    const ids = memberRows.map((m) => m.user_id);
    const profiles = ids.length ? (check(await sb().from("profiles").select("*").in("id", ids)) as Profile[]) : [];
    return {
      org: check(o) as Organization,
      roles: check(roles) as Role[],
      members: memberRows,
      profiles: Object.fromEntries(profiles.map((p) => [p.id, p])),
    };
  };

  return {
    ...empty,

    load: async (orgId, userId, access) => {
      accessLevel = access;
      set({ ...empty, orgId, userId, loading: true });
      const admin = access === "admin";
      const [team, tasks, subs, exts, notes, invites, hooks] = await Promise.all([
        loadTeam(orgId),
        loadTasks(orgId),
        sb().from("submissions").select("*").eq("org_id", orgId).order("created_at", { ascending: false }).limit(1000),
        sb().from("extension_requests").select("*").eq("org_id", orgId).order("created_at", { ascending: false }).limit(500),
        sb().from("notifications").select("*").eq("org_id", orgId).eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
        admin ? sb().from("invites").select("*").eq("org_id", orgId).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
        admin ? sb().from("webhooks").select("*").eq("org_id", orgId).order("created_at") : Promise.resolve({ data: [], error: null }),
      ]);
      if (get().orgId !== orgId) return;
      set({
        ...team,
        tasks,
        submissions: check(subs) as Submission[],
        extensions: check(exts) as ExtensionRequest[],
        notifications: check(notes) as AppNotification[],
        invites: check(invites) as Invite[],
        webhooks: check(hooks) as Webhook[],
        loading: false,
      });
    },

    subscribe: () => {
      const { orgId, userId } = get();
      if (!orgId || !userId) return () => {};
      if (channel) void sb().removeChannel(channel);
      const filter = `org_id=eq.${orgId}`;
      const apply = <K extends "tasks" | "submissions" | "extensions">(key: K) =>
        (payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) => {
          set((s) => {
            const list = s[key] as unknown as Row[];
            if (payload.eventType === "DELETE") return { [key]: remove(list, String(payload.old.id)) } as Partial<DataState>;
            return { [key]: upsert(list, payload.new as unknown as Row) } as Partial<DataState>;
          });
        };
      channel = sb()
        .channel(`org-${orgId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter }, apply("tasks"))
        .on("postgres_changes", { event: "*", schema: "public", table: "submissions", filter }, apply("submissions"))
        .on("postgres_changes", { event: "*", schema: "public", table: "extension_requests", filter }, apply("extensions"))
        .on("postgres_changes", { event: "*", schema: "public", table: "org_members", filter }, () => void get().refreshTeam())
        .on("postgres_changes", { event: "*", schema: "public", table: "roles", filter }, () => void get().refreshTeam())
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          (payload) => {
            const n = payload.new as AppNotification;
            if (n.org_id !== get().orgId) return;
            set((s) => ({ notifications: upsert(s.notifications, n) }));
            toast({ title: n.title, description: n.body ?? undefined, tone: n.type.includes("overdue") || n.type.includes("due_soon") ? "reminder" : "default" }, 7000);
            systemNotify(n.title, n.body ?? "", n.id);
            if (n.task_id) void get().refreshTask(n.task_id);
          })
        .subscribe();

      // Rows that become invisible (e.g. a teammate claimed a role task) don't arrive over realtime,
      // so resync on focus and every 2 minutes.
      const resync = () => document.visibilityState === "visible" && void get().refreshTasks();
      const timer = setInterval(resync, 120000);
      document.addEventListener("visibilitychange", resync);
      return () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", resync);
        if (channel) void sb().removeChannel(channel);
        channel = null;
      };
    },

    reset: () => set({ ...empty }),

    refreshTasks: async () => {
      const id = get().orgId;
      if (!id) return;
      const tasks = await loadTasks(id);
      if (get().orgId === id) set({ tasks });
    },
    refreshTask: async (id) => {
      const r = await sb().from("tasks").select("*").eq("id", id).maybeSingle();
      if (r.data) set((s) => ({ tasks: upsert(s.tasks, r.data as Task) }));
      else set((s) => ({ tasks: remove(s.tasks, id) }));
      if (accessLevel !== "member" || true) {
        const subs = await sb().from("submissions").select("*").eq("task_id", id).order("created_at", { ascending: false });
        const exts = await sb().from("extension_requests").select("*").eq("task_id", id);
        set((s) => ({
          submissions: [...((subs.data ?? []) as Submission[]), ...s.submissions.filter((x) => x.task_id !== id)],
          extensions: [...((exts.data ?? []) as ExtensionRequest[]), ...s.extensions.filter((x) => x.task_id !== id)],
        }));
      }
    },
    refreshTeam: async () => {
      const id = get().orgId;
      if (!id) return;
      const team = await loadTeam(id);
      if (get().orgId === id) set(team);
    },

    createTask: async (input) => {
      const row = check(
        await sb().from("tasks").insert({ ...input, org_id: org(), created_by: get().userId }).select().single(),
      ) as Task;
      set((s) => ({ tasks: upsert(s.tasks, row) }));
      if (row.is_template) setTimeout(() => void get().refreshTasks(), 800);
      return row;
    },
    updateTask: async (id, patch) => {
      const row = check(await sb().from("tasks").update(patch).eq("id", id).select().single()) as Task;
      set((s) => ({ tasks: upsert(s.tasks, row) }));
    },
    deleteTask: async (id) => {
      check(await sb().from("tasks").delete().eq("id", id));
      set((s) => ({ tasks: remove(s.tasks, id) }));
    },
    claim: async (id) => {
      try {
        await rpc("claim_task", { p_task: id });
      } finally {
        await get().refreshTask(id);
      }
    },
    start: async (id) => {
      await rpc("start_task", { p_task: id });
      await get().refreshTask(id);
    },
    submit: async (id, input) => {
      const t = get().tasks.find((x) => x.id === id);
      const files: SubmissionFile[] = [];
      for (const f of input.files) {
        const path = `${org()}/${id}/${createId()}-${f.name.replace(/[^\w.\-]+/g, "_")}`;
        check(await sb().storage.from("submissions").upload(path, f, { contentType: f.type || undefined }));
        files.push({ path, name: f.name, size: f.size, type: f.type });
      }
      await rpc("submit_task", {
        p_task: id,
        p_note: input.note,
        p_links: input.links,
        p_files: files,
        p_late_category: input.lateCategory ?? null,
        p_late_reason: input.lateReason ?? null,
      });
      await get().refreshTask(id);
      if (t?.is_personal) return;
    },
    completePersonal: async (id, done) => {
      if (done) {
        await rpc("submit_task", { p_task: id, p_note: null });
        await get().refreshTask(id);
      } else {
        await get().updateTask(id, { status: "todo" });
      }
    },
    review: async (submissionId, approve, note, newDue) => {
      const sub = get().submissions.find((s) => s.id === submissionId);
      await rpc("review_submission", { p_submission: submissionId, p_approve: approve, p_note: note ?? null, p_new_due: newDue ?? null });
      if (sub) await get().refreshTask(sub.task_id);
    },
    requestExtension: async (taskId, newDue, reason) => {
      await rpc("request_extension", { p_task: taskId, p_new_due: newDue, p_reason: reason });
      await get().refreshTask(taskId);
    },
    decideExtension: async (id, approve, note) => {
      const ext = get().extensions.find((e) => e.id === id);
      await rpc("decide_extension", { p_request: id, p_approve: approve, p_note: note ?? null });
      if (ext) await get().refreshTask(ext.task_id);
    },
    plan: async (id, start, end) => {
      const prev = get().tasks.find((t) => t.id === id);
      if (prev) set((s) => ({ tasks: upsert(s.tasks, { ...prev, planned_start: start, planned_end: end }) }));
      try {
        await rpc("plan_task", { p_task: id, p_start: start, p_end: end });
      } catch (e) {
        if (prev) set((s) => ({ tasks: upsert(s.tasks, prev) }));
        throw e;
      }
    },
    fetchEvents: async (taskId) =>
      check(await sb().from("task_events").select("*").eq("task_id", taskId).order("id", { ascending: true })) as TaskEvent[],
    fileUrl: async (path) => {
      const r = await sb().storage.from("submissions").createSignedUrl(path, 300);
      return r.data?.signedUrl ?? null;
    },
    markRead: async (ids) => {
      const now = new Date().toISOString();
      set((s) => ({
        notifications: s.notifications.map((n) => (!n.read_at && (!ids || ids.includes(n.id)) ? { ...n, read_at: now } : n)),
      }));
      await rpc("mark_notifications_read", { p_ids: ids ?? null });
    },

    saveRole: async (role) => {
      if (role.id) check(await sb().from("roles").update({ name: role.name, color: role.color, description: role.description ?? null }).eq("id", role.id));
      else check(await sb().from("roles").insert({ org_id: org(), name: role.name, color: role.color ?? "#0A84FF", description: role.description ?? null }));
      await get().refreshTeam();
    },
    deleteRole: async (id) => {
      check(await sb().from("roles").delete().eq("id", id));
      await get().refreshTeam();
    },
    updateMember: async (userId, patch) => {
      await rpc("update_member", {
        p_org: org(),
        p_user: userId,
        p_access: patch.access ?? null,
        p_role: patch.roleId ?? null,
        p_clear_role: patch.roleId === null,
        p_active: patch.active ?? null,
      });
      await get().refreshTeam();
    },
    createInvite: async (input) => {
      const row = check(
        await sb().from("invites").insert({
          org_id: org(),
          role_id: input.role_id,
          access: input.access,
          max_uses: input.max_uses,
          email: input.email?.trim() || null,
          expires_at: new Date(Date.now() + input.days * 86400000).toISOString(),
        }).select().single(),
      ) as Invite;
      set((s) => ({ invites: [row, ...s.invites] }));
      return row;
    },
    revokeInvite: async (id) => {
      check(await sb().from("invites").update({ revoked: true }).eq("id", id));
      set((s) => ({ invites: s.invites.map((i) => (i.id === id ? { ...i, revoked: true } : i)) }));
    },
    updateOrg: async (patch) => {
      const row = check(await sb().from("organizations").update(patch).eq("id", org()).select().single()) as Organization;
      set({ org: row });
    },
    saveWebhook: async (w) => {
      const payload = { name: w.name ?? "AI agent", url: w.url.trim(), events: w.events, active: w.active ?? true };
      if (w.id) check(await sb().from("webhooks").update(payload).eq("id", w.id));
      else check(await sb().from("webhooks").insert({ ...payload, org_id: org() }));
      const hooks = check(await sb().from("webhooks").select("*").eq("org_id", org()).order("created_at")) as Webhook[];
      set({ webhooks: hooks });
    },
    deleteWebhook: async (id) => {
      check(await sb().from("webhooks").delete().eq("id", id));
      set((s) => ({ webhooks: remove(s.webhooks, id) }));
    },
    testWebhook: async (id) => {
      await rpc("test_webhook", { p_webhook: id });
    },
    webhookStatus: async () => {
      const rows = (await rpc("webhook_status", { p_org: org() })) as {
        webhook_id: string; status_code: number | null; error: string | null; last_called_at: string | null;
      }[];
      return Object.fromEntries(rows.map((r) => [r.webhook_id, r]));
    },
  };
});

export const profileName = (profiles: Record<string, Profile>, id: string | null | undefined) =>
  (id && (profiles[id]?.full_name || profiles[id]?.email)) || "Unknown";
