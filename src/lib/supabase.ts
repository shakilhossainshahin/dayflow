"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Public project URL + publishable key. These are safe to ship to the browser: every table is
 * protected by row-level security. Override with env vars for another project.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://yzroafewtenzsuqpuvtr.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_7-XytiWpZkksKTFODOc6Ag_HA7L9GHl";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "dayflow:auth" },
      realtime: { params: { eventsPerSecond: 10 } },
    });
  }
  return client;
}
