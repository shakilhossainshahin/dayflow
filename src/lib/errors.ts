const MESSAGES: Record<string, string> = {
  LATE_REASON_REQUIRED: "This task is past its deadline. Pick a reason and explain the delay (at least 10 characters).",
  INVALID_STATUS: "This task can't do that in its current state. Refresh and try again.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "That item no longer exists or you can't see it.",
  ALREADY_TAKEN: "Someone else already took this task.",
  NOT_CLAIMABLE: "This task can't be taken.",
  ALREADY_REVIEWED: "This submission was already reviewed.",
  NOTE_REQUIRED: "Tell the member what to change.",
  REASON_REQUIRED: "Explain why you need more time (at least 10 characters).",
  NEW_DUE_TOO_EARLY: "The new deadline must be later than the current one.",
  ALREADY_PENDING: "There's already a pending request for more time.",
  ALREADY_DECIDED: "That request was already decided.",
  INVALID_TIME: "End time must be after the start time.",
  INVITE_INVALID: "That invite code isn't valid.",
  INVITE_EXPIRED: "That invite has expired. Ask your admin for a new one.",
  INVITE_USED_UP: "That invite has been used up. Ask your admin for a new one.",
  INVITE_EMAIL_MISMATCH: "That invite was sent to a different email address.",
  LAST_ADMIN: "A workspace needs at least one admin.",
  ASSIGNEE_NOT_IN_WORKSPACE: "That person isn't in this workspace.",
  ROLE_NOT_IN_WORKSPACE: "That role isn't in this workspace.",
  NAME_REQUIRED: "Give it a name.",
  NOT_AUTHENTICATED: "Please sign in again.",
  "Invalid login credentials": "Wrong email or password.",
  "User already registered": "An account with this email already exists. Sign in instead.",
};

export function friendlyError(err: unknown): string {
  const raw =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && "message" in err
        ? String((err as { message: unknown }).message)
        : "Something went wrong.";
  for (const [k, v] of Object.entries(MESSAGES)) if (raw.includes(k)) return v;
  if (/duplicate key.*roles_org_id_name/.test(raw)) return "A role with that name already exists.";
  if (/Failed to fetch|NetworkError/i.test(raw)) return "You're offline or the server can't be reached.";
  return raw;
}
