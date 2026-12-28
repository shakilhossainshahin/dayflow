/**
 * Public project URL + publishable key. These are safe to ship to the browser: every table is
 * protected by row-level security. Override with env vars for another project.
 * (Kept out of the "use client" module so server routes such as /api/mcp can import them.)
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://yzroafewtenzsuqpuvtr.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_7-XytiWpZkksKTFODOc6Ag_HA7L9GHl";
