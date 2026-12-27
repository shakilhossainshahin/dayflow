"use client";

import type { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import type { Member, Organization, Profile } from "@/types/db";

export type Membership = Member & { organization: Organization };
type Status = "loading" | "signed_out" | "signed_in" | "recovery";

const ORG_KEY = "dayflow:org";

interface SessionState {
  status: Status;
  user: User | null;
  profile: Profile | null;
  memberships: Membership[];
  orgId: string | null;
  init: () => () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  refreshMemberships: () => Promise<void>;
  setOrg: (id: string) => void;
  createOrg: (name: string) => Promise<string>;
  joinOrg: (code: string) => Promise<string>;
  updateProfile: (fullName: string) => Promise<void>;
}

const unwrap = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export const useSession = create<SessionState>()((set, get) => {
  const loadUser = async (user: User) => {
    const sb = supabase();
    const [profile, members] = await Promise.all([
      sb.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      sb.from("org_members").select("*, organization:organizations(*)").eq("user_id", user.id).eq("active", true),
    ]);
    const memberships = ((members.data ?? []) as Membership[]).filter((m) => m.organization);
    const saved = typeof window !== "undefined" ? localStorage.getItem(ORG_KEY) : null;
    const orgId = memberships.find((m) => m.org_id === saved)?.org_id ?? memberships[0]?.org_id ?? null;
    set({ user, profile: (profile.data as Profile) ?? null, memberships, orgId, status: get().status === "recovery" ? "recovery" : "signed_in" });
  };

  return {
    status: "loading",
    user: null,
    profile: null,
    memberships: [],
    orgId: null,

    init: () => {
      const sb = supabase();
      sb.auth.getSession().then(({ data }) => {
        if (data.session?.user) void loadUser(data.session.user);
        else set({ status: "signed_out" });
      });
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        // Defer Supabase calls out of the auth callback (avoids a client deadlock).
        setTimeout(() => {
          if (event === "PASSWORD_RECOVERY") set({ status: "recovery" });
          if (event === "SIGNED_OUT" || !session?.user) {
            set({ status: "signed_out", user: null, profile: null, memberships: [], orgId: null });
            return;
          }
          if (event === "SIGNED_IN" && get().user?.id !== session.user.id) void loadUser(session.user);
        }, 0);
      });
      return () => data.subscription.unsubscribe();
    },

    signIn: async (email, password) => {
      const r = await supabase().auth.signInWithPassword({ email: email.trim(), password });
      if (r.error) throw new Error(r.error.message);
    },
    signUp: async (fullName, email, password) => {
      const r = unwrap(
        await supabase().auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin },
        }),
      );
      if (!r.session) throw new Error("Check your email to confirm your account, then sign in.");
    },
    signOut: async () => {
      await supabase().auth.signOut();
      localStorage.removeItem(ORG_KEY);
    },
    resetPassword: async (email) => {
      unwrap(await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin }));
    },
    updatePassword: async (password) => {
      const r = await supabase().auth.updateUser({ password });
      if (r.error) throw new Error(r.error.message);
      set({ status: "signed_in" });
    },
    refreshMemberships: async () => {
      const u = get().user;
      if (u) await loadUser(u);
    },
    setOrg: (id) => {
      localStorage.setItem(ORG_KEY, id);
      set({ orgId: id });
    },
    createOrg: async (name) => {
      const id = unwrap(await supabase().rpc("create_organization", { p_name: name, p_app_url: window.location.origin })) as string;
      localStorage.setItem(ORG_KEY, id);
      await get().refreshMemberships();
      set({ orgId: id });
      return id;
    },
    joinOrg: async (code) => {
      const id = unwrap(await supabase().rpc("accept_invite", { p_code: code })) as string;
      localStorage.setItem(ORG_KEY, id);
      await get().refreshMemberships();
      set({ orgId: id });
      return id;
    },
    updateProfile: async (fullName) => {
      const u = get().user;
      if (!u) return;
      const p = unwrap(await supabase().from("profiles").update({ full_name: fullName.trim() }).eq("id", u.id).select().single());
      set({ profile: p as Profile });
    },
  };
});

export const useMembership = (): Membership | null => {
  const memberships = useSession((s) => s.memberships);
  const orgId = useSession((s) => s.orgId);
  return memberships.find((m) => m.org_id === orgId) ?? null;
};
