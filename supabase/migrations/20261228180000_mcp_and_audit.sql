-- =====================================================================
-- Dayflow: MCP server access (admin-only keys) + security audit fixes
-- =====================================================================

-- ---------- Audit: internal helpers must not be callable over the API ----------
-- (notify_*/log_event let any signed-in user forge notifications/events;
--  cron/trigger functions should only run from the DB itself)
revoke execute on function public.log_event(uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.notify_user(uuid, uuid, text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.notify_managers(uuid, text, text, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.notify_role(uuid, uuid, text, text, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.check_deadlines() from public, anon, authenticated;
revoke execute on function public.generate_recurring_instances(uuid) from public, anon, authenticated;
revoke execute on function public.dispatch_webhooks() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.tasks_validate() from public, anon, authenticated;
revoke execute on function public.tasks_after_insert() from public, anon, authenticated;
revoke execute on function public.tasks_after_update() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- ---------- MCP keys ----------
create table if not exists public.mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  token_hash text not null unique,
  token_prefix text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  use_count bigint not null default 0,
  revoked_at timestamptz
);
create index if not exists mcp_tokens_org_idx on public.mcp_tokens (org_id);
alter table public.mcp_tokens enable row level security;
drop policy if exists mcp_tokens_admin_read on public.mcp_tokens;
create policy mcp_tokens_admin_read on public.mcp_tokens for select to authenticated using (public.is_admin(org_id));
revoke all on public.mcp_tokens from public, anon, authenticated;
grant select (id, org_id, user_id, name, token_prefix, created_at, last_used_at, use_count, revoked_at)
  on public.mcp_tokens to authenticated;

create or replace function public.create_mcp_token(p_org uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_raw text; v_id uuid;
begin
  if not public.is_admin(p_org) then raise exception 'FORBIDDEN: only admins can create MCP keys'; end if;
  if (select count(*) from mcp_tokens where org_id = p_org and revoked_at is null) >= 20 then
    raise exception 'LIMIT: revoke an old key first (max 20 active keys)';
  end if;
  v_raw := 'dfmcp_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into mcp_tokens (org_id, user_id, name, token_hash, token_prefix)
  values (p_org, auth.uid(), coalesce(nullif(trim(p_name), ''), 'AI model'),
          encode(extensions.digest(v_raw, 'sha256'), 'hex'), left(v_raw, 14))
  returning id into v_id;
  perform log_event(p_org, null, 'mcp.key_created', jsonb_build_object('key_id', v_id, 'name', p_name));
  return jsonb_build_object('id', v_id, 'token', v_raw);
end $$;

create or replace function public.revoke_mcp_token(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select org_id into v_org from mcp_tokens where id = p_id;
  if v_org is null then raise exception 'NOT_FOUND'; end if;
  if not public.is_admin(v_org) then raise exception 'FORBIDDEN'; end if;
  update mcp_tokens set revoked_at = coalesce(revoked_at, now()) where id = p_id;
  perform log_event(v_org, null, 'mcp.key_revoked', jsonb_build_object('key_id', p_id));
end $$;

-- ---------- helpers (not exposed) ----------
create or replace function public._mcp_role(p_org uuid, p_ref text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if p_ref is null or trim(p_ref) = '' then return null; end if;
  select id into v from roles where org_id = p_org and (id::text = trim(p_ref) or lower(name) = lower(trim(p_ref)));
  if v is null then
    raise exception 'Unknown role "%". Existing roles: %', p_ref,
      coalesce((select string_agg(name, ', ' order by name) from roles where org_id = p_org), 'none');
  end if;
  return v;
end $$;

create or replace function public._mcp_member(p_org uuid, p_ref text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid; n int;
begin
  if p_ref is null or trim(p_ref) = '' then return null; end if;
  select count(*), min(m.user_id::text)::uuid into n, v
  from org_members m join profiles p on p.id = m.user_id
  where m.org_id = p_org and m.active
    and (m.user_id::text = trim(p_ref) or lower(p.email) = lower(trim(p_ref)) or lower(p.full_name) = lower(trim(p_ref)));
  if n = 0 then
    select count(*), min(m.user_id::text)::uuid into n, v
    from org_members m join profiles p on p.id = m.user_id
    where m.org_id = p_org and m.active and lower(p.full_name) like lower(trim(p_ref)) || '%';
  end if;
  if n = 0 then raise exception 'No active member matches "%". Use list_members to see names/emails.', p_ref; end if;
  if n > 1 then raise exception 'More than one member matches "%"; use their email.', p_ref; end if;
  return v;
end $$;

create or replace function public._mcp_task_json(t public.tasks) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'title', t.title, 'status', t.status, 'priority', t.priority,
    'due_at', t.due_at, 'planned_start', t.planned_start, 'planned_end', t.planned_end,
    'role', (select name from roles where id = t.role_id),
    'assignee', (select jsonb_build_object('name', full_name, 'email', email) from profiles where id = t.assignee_id),
    'overdue', (t.due_at is not null and t.due_at < now() and t.status in ('todo', 'in_progress', 'changes_requested')),
    'was_late', t.was_late, 'requires_review', t.requires_review,
    'repeating', case when t.is_template then t.recurrence::text when t.parent_id is not null then 'instance' end,
    'submitted_at', t.submitted_at, 'completed_at', t.completed_at, 'created_at', t.created_at)
$$;

create or replace function public._mcp_ts(p jsonb, k text) returns timestamptz
language plpgsql immutable as $$
declare v text := nullif(trim(coalesce(p->>k, '')), '');
begin
  if v is null then return null; end if;
  if v !~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$' then
    raise exception '"%" must be an ISO 8601 date-time with timezone offset, e.g. 2026-12-30T17:00:00+06:00 (got "%")', k, v;
  end if;
  return v::timestamptz;
end $$;

revoke execute on function public._mcp_role(uuid, text), public._mcp_member(uuid, text),
  public._mcp_task_json(public.tasks), public._mcp_ts(jsonb, text) from public, anon, authenticated;

-- ---------- the MCP dispatcher ----------
create or replace function public.mcp_call(p_token text, p_tool text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  k mcp_tokens; v_org uuid; v_uid uuid; a jsonb := coalesce(p_args, '{}'::jsonb);
  t tasks; v_id uuid; v_role uuid; v_user uuid; v_res jsonb; v_lim int; v_days int; v_org_row organizations;
  v_rec text; v_sub uuid; v_code text;
begin
  -- 1) authenticate the key and require a CURRENT active admin
  select * into k from mcp_tokens
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and revoked_at is null;
  if not found then raise exception 'UNAUTHORIZED: invalid or revoked Dayflow MCP key'; end if;
  if not exists (select 1 from org_members where org_id = k.org_id and user_id = k.user_id and active and access = 'admin') then
    raise exception 'FORBIDDEN: this key''s owner is no longer an admin of the workspace';
  end if;
  v_org := k.org_id; v_uid := k.user_id;
  update mcp_tokens set last_used_at = now(), use_count = use_count + 1 where id = k.id;
  -- act as that admin for auth.uid()-based checks, triggers and audit trail
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  select * into v_org_row from organizations where id = v_org;

  case p_tool
  -- ---------------------------------------------------------------
  when 'workspace_overview' then
    return jsonb_build_object(
      'workspace', jsonb_build_object('name', v_org_row.name, 'timezone', v_org_row.timezone, 'work_days', v_org_row.work_days),
      'now', now(),
      'you', (select jsonb_build_object('name', full_name, 'email', email) from profiles where id = v_uid),
      'roles', coalesce((select jsonb_agg(jsonb_build_object('name', r.name, 'members',
                 (select count(*) from org_members m where m.org_id = v_org and m.role_id = r.id and m.active)) order by r.name)
                 from roles r where r.org_id = v_org), '[]'),
      'members_active', (select count(*) from org_members where org_id = v_org and active),
      'tasks_by_status', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from tasks
                 where org_id = v_org and not is_template and not is_personal group by status) s), '{}'),
      'overdue_now', (select count(*) from tasks where org_id = v_org and not is_template and not is_personal
                 and due_at < now() and status in ('todo', 'in_progress', 'changes_requested')),
      'awaiting_review', (select count(*) from submissions where org_id = v_org and review_status = 'pending'),
      'pending_extension_requests', (select count(*) from extension_requests where org_id = v_org and status = 'pending'));

  when 'list_members' then
    return coalesce((select jsonb_agg(jsonb_build_object('name', p.full_name, 'email', p.email, 'access', m.access,
             'role', r.name, 'active', m.active) order by m.active desc, p.full_name)
           from org_members m join profiles p on p.id = m.user_id left join roles r on r.id = m.role_id
           where m.org_id = v_org and (m.active or coalesce((a->>'include_removed')::boolean, false))), '[]');

  when 'list_tasks' then
    v_lim := least(greatest(coalesce((a->>'limit')::int, 50), 1), 200);
    v_role := public._mcp_role(v_org, a->>'role');
    v_user := case when a->>'assignee' in ('none', 'unassigned') then null else public._mcp_member(v_org, a->>'assignee') end;
    return coalesce((select jsonb_agg(public._mcp_task_json(x) order by x.due_at nulls last, x.created_at) from (
      select * from tasks x where x.org_id = v_org and not x.is_personal
        and (x.is_template = coalesce((a->>'repeating_templates')::boolean, false))
        and (not (a ? 'status') or x.status::text in (select jsonb_array_elements_text(
              case jsonb_typeof(a->'status') when 'array' then a->'status' else jsonb_build_array(a->'status') end)))
        and (a ? 'status' or coalesce((a->>'include_done')::boolean, false) or x.status <> 'approved')
        and (v_role is null or x.role_id = v_role)
        and (a->>'assignee' is null or (a->>'assignee' in ('none', 'unassigned') and x.assignee_id is null) or x.assignee_id = v_user)
        and (not coalesce((a->>'overdue_only')::boolean, false)
             or (x.due_at < now() and x.status in ('todo', 'in_progress', 'changes_requested')))
        and (public._mcp_ts(a, 'due_after') is null or x.due_at >= public._mcp_ts(a, 'due_after'))
        and (public._mcp_ts(a, 'due_before') is null or x.due_at < public._mcp_ts(a, 'due_before'))
        and (a->>'search' is null or x.title ilike '%' || (a->>'search') || '%' or x.description ilike '%' || (a->>'search') || '%')
      order by x.due_at nulls last, x.created_at limit v_lim) x), '[]');

  when 'get_task' then
    select * into t from tasks where id = (a->>'task_id')::uuid and org_id = v_org and not is_personal;
    if not found then raise exception 'Task not found'; end if;
    return public._mcp_task_json(t) || jsonb_build_object(
      'description', t.description, 'reminder_minutes', t.reminder_minutes,
      'submissions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'by', p.full_name, 'at', s.created_at,
          'note', s.note, 'links', s.links, 'files', jsonb_array_length(s.files), 'is_late', s.is_late,
          'late_by_minutes', s.late_by_minutes, 'late_reason_category', s.late_reason_category, 'late_reason', s.late_reason,
          'review_status', s.review_status, 'review_note', s.review_note) order by s.created_at)
        from submissions s join profiles p on p.id = s.user_id where s.task_id = t.id), '[]'),
      'extension_requests', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'by', p.full_name, 'requested_due_at',
          e.requested_due_at, 'reason', e.reason, 'status', e.status, 'decision_note', e.decision_note) order by e.created_at)
        from extension_requests e join profiles p on p.id = e.user_id where e.task_id = t.id), '[]'),
      'activity', coalesce((select jsonb_agg(jsonb_build_object('type', ev.type, 'at', ev.created_at,
          'by', (select full_name from profiles where id = ev.actor_id), 'data', ev.data) order by ev.created_at desc)
        from (select * from task_events where task_id = t.id order by created_at desc limit 25) ev), '[]'));

  when 'create_task' then
    if coalesce(trim(a->>'title'), '') = '' then raise exception '"title" is required'; end if;
    v_rec := coalesce(nullif(a->>'repeat', ''), 'none');
    if v_rec not in ('none', 'daily', 'weekdays') then raise exception '"repeat" must be none, daily or weekdays'; end if;
    v_role := public._mcp_role(v_org, a->>'role');
    v_user := public._mcp_member(v_org, a->>'assignee');
    if v_role is null and v_user is null then raise exception 'Give a "role" (anyone in that role can take it) and/or an "assignee"'; end if;
    if v_rec = 'none' then
      insert into tasks (org_id, title, description, role_id, assignee_id, created_by, priority, due_at,
                         planned_start, planned_end, requires_review, reminder_minutes)
      values (v_org, trim(a->>'title'), nullif(a->>'description', ''), v_role, v_user, v_uid,
              coalesce(nullif(a->>'priority', ''), 'medium')::task_priority, public._mcp_ts(a, 'due_at'),
              public._mcp_ts(a, 'planned_start'), public._mcp_ts(a, 'planned_end'),
              coalesce((a->>'requires_review')::boolean, true), coalesce((a->>'reminder_minutes')::int, 30))
      returning * into t;
    else
      insert into tasks (org_id, title, description, role_id, assignee_id, created_by, priority, requires_review,
                         reminder_minutes, is_template, recurrence, recurrence_until, due_time, instance_date)
      values (v_org, trim(a->>'title'), nullif(a->>'description', ''), v_role, v_user, v_uid,
              coalesce(nullif(a->>'priority', ''), 'medium')::task_priority, coalesce((a->>'requires_review')::boolean, true),
              coalesce((a->>'reminder_minutes')::int, 30), true, v_rec::recurrence_type,
              nullif(a->>'repeat_until', '')::date, coalesce(nullif(a->>'due_time', ''), '17:00')::time,
              coalesce(nullif(a->>'start_date', '')::date, (now() at time zone v_org_row.timezone)::date))
      returning * into t;
    end if;
    return jsonb_build_object('created', public._mcp_task_json(t));

  when 'update_task' then
    select * into t from tasks where id = (a->>'task_id')::uuid and org_id = v_org and not is_personal for update;
    if not found then raise exception 'Task not found'; end if;
    update tasks set
      title = coalesce(nullif(trim(a->>'title'), ''), title),
      description = case when a ? 'description' then nullif(a->>'description', '') else description end,
      due_at = case when a ? 'due_at' then public._mcp_ts(a, 'due_at') else due_at end,
      planned_start = case when a ? 'planned_start' then public._mcp_ts(a, 'planned_start') else planned_start end,
      planned_end = case when a ? 'planned_end' then public._mcp_ts(a, 'planned_end') else planned_end end,
      priority = coalesce(nullif(a->>'priority', '')::task_priority, priority),
      role_id = case when a ? 'role' then public._mcp_role(v_org, a->>'role') else role_id end,
      assignee_id = case when a ? 'assignee' then
                      case when a->>'assignee' in ('', 'none', 'unassigned') then null else public._mcp_member(v_org, a->>'assignee') end
                    else assignee_id end,
      requires_review = coalesce((a->>'requires_review')::boolean, requires_review),
      reminder_minutes = coalesce((a->>'reminder_minutes')::int, reminder_minutes),
      due_time = case when is_template and a ? 'due_time' then nullif(a->>'due_time', '')::time else due_time end,
      recurrence_until = case when is_template and a ? 'repeat_until' then nullif(a->>'repeat_until', '')::date else recurrence_until end
    where id = t.id returning * into t;
    perform log_event(v_org, t.id, 'task.updated', jsonb_build_object('via', 'mcp', 'fields', (select jsonb_agg(x) from jsonb_object_keys(a - 'task_id') x)));
    return jsonb_build_object('updated', public._mcp_task_json(t));

  when 'delete_task' then
    select * into t from tasks where id = (a->>'task_id')::uuid and org_id = v_org and not is_personal;
    if not found then raise exception 'Task not found'; end if;
    perform log_event(v_org, null, 'task.deleted', jsonb_build_object('via', 'mcp', 'task_id', t.id, 'title', t.title));
    delete from tasks where id = t.id;
    return jsonb_build_object('deleted', t.title);

  when 'list_pending' then
    return jsonb_build_object(
      'submissions_awaiting_review', coalesce((select jsonb_agg(jsonb_build_object('submission_id', s.id, 'task_id', s.task_id,
          'task', x.title, 'by', p.full_name, 'at', s.created_at, 'note', s.note, 'links', s.links,
          'is_late', s.is_late, 'late_by_minutes', s.late_by_minutes, 'late_reason', s.late_reason) order by s.created_at)
        from submissions s join tasks x on x.id = s.task_id join profiles p on p.id = s.user_id
        where s.org_id = v_org and s.review_status = 'pending'), '[]'),
      'extension_requests', coalesce((select jsonb_agg(jsonb_build_object('request_id', e.id, 'task_id', e.task_id,
          'task', x.title, 'by', p.full_name, 'current_due_at', e.current_due_at, 'requested_due_at', e.requested_due_at,
          'reason', e.reason) order by e.created_at)
        from extension_requests e join tasks x on x.id = e.task_id join profiles p on p.id = e.user_id
        where e.org_id = v_org and e.status = 'pending'), '[]'));

  when 'review_submission' then
    v_sub := nullif(a->>'submission_id', '')::uuid;
    if v_sub is null then
      select s.id into v_sub from submissions s where s.task_id = nullif(a->>'task_id', '')::uuid and s.org_id = v_org
        and s.review_status = 'pending' order by s.created_at desc limit 1;
    end if;
    if v_sub is null or not exists (select 1 from submissions where id = v_sub and org_id = v_org) then
      raise exception 'No pending submission found (give submission_id or task_id)';
    end if;
    perform public.review_submission(v_sub, (a->>'approve')::boolean, a->>'note', public._mcp_ts(a, 'new_due_at'));
    return jsonb_build_object('ok', true, 'decision', case when (a->>'approve')::boolean then 'approved' else 'changes_requested' end);

  when 'decide_extension' then
    if not exists (select 1 from extension_requests where id = (a->>'request_id')::uuid and org_id = v_org) then
      raise exception 'Extension request not found';
    end if;
    perform public.decide_extension((a->>'request_id')::uuid, (a->>'approve')::boolean, a->>'note');
    return jsonb_build_object('ok', true, 'decision', case when (a->>'approve')::boolean then 'approved' else 'rejected' end);

  when 'team_report' then
    v_days := least(greatest(coalesce((a->>'days')::int, 30), 1), 365);
    return jsonb_build_object('period_days', v_days,
      'by_role', coalesce((select jsonb_agg(r order by r->>'role') from (
        select jsonb_build_object('role', coalesce(ro.name, 'No role'),
          'open', count(*) filter (where x.status in ('todo', 'in_progress', 'changes_requested')),
          'overdue', count(*) filter (where x.status in ('todo', 'in_progress', 'changes_requested') and x.due_at < now()),
          'awaiting_review', count(*) filter (where x.status = 'submitted'),
          'done', count(*) filter (where x.status = 'approved' and x.completed_at >= now() - make_interval(days => v_days)),
          'done_on_time', count(*) filter (where x.status = 'approved' and not x.was_late and x.completed_at >= now() - make_interval(days => v_days))) r
        from tasks x left join roles ro on ro.id = x.role_id
        where x.org_id = v_org and not x.is_template and not x.is_personal group by ro.name) q), '[]'),
      'by_person', coalesce((select jsonb_agg(r order by r->>'name') from (
        select jsonb_build_object('name', p.full_name, 'email', p.email,
          'open', count(x.id) filter (where x.status in ('todo', 'in_progress', 'changes_requested')),
          'overdue', count(x.id) filter (where x.status in ('todo', 'in_progress', 'changes_requested') and x.due_at < now()),
          'done', count(x.id) filter (where x.status = 'approved' and x.completed_at >= now() - make_interval(days => v_days)),
          'done_late', count(x.id) filter (where x.status = 'approved' and x.was_late and x.completed_at >= now() - make_interval(days => v_days))) r
        from org_members m join profiles p on p.id = m.user_id
        left join tasks x on x.assignee_id = m.user_id and x.org_id = v_org and not x.is_template and not x.is_personal
        where m.org_id = v_org and m.active group by p.full_name, p.email) q), '[]'),
      'late_submissions', coalesce((select jsonb_agg(jsonb_build_object('task', x.title, 'by', p.full_name, 'at', s.created_at,
          'late_by_minutes', s.late_by_minutes, 'category', s.late_reason_category, 'reason', s.late_reason) order by s.created_at desc)
        from submissions s join tasks x on x.id = s.task_id join profiles p on p.id = s.user_id
        where s.org_id = v_org and s.is_late and s.created_at >= now() - make_interval(days => v_days)), '[]'));

  when 'create_invite' then
    v_role := public._mcp_role(v_org, a->>'role');
    insert into invites (org_id, role_id, access, max_uses, expires_at, created_by)
    values (v_org, v_role, coalesce(nullif(a->>'access', ''), 'member')::access_level,
            coalesce((a->>'max_uses')::int, 10), now() + make_interval(days => least(greatest(coalesce((a->>'expires_in_days')::int, 14), 1), 60)), v_uid)
    returning code into v_code;
    return jsonb_build_object('invite_link', rtrim(coalesce(nullif(v_org_row.app_url, ''), 'https://dayflow-kineti-q.vercel.app'), '/') || '/?invite=' || v_code,
      'role', a->>'role', 'access', coalesce(nullif(a->>'access', ''), 'member'));

  when 'update_member' then
    v_user := public._mcp_member(v_org, a->>'member');
    if v_user is null then raise exception '"member" is required'; end if;
    v_role := case when a->>'role' in ('none', '') then null else public._mcp_role(v_org, a->>'role') end;
    perform public.update_member(v_org, v_user, nullif(a->>'access', '')::access_level, v_role,
      coalesce(a->>'role' in ('none', ''), false), (a->>'active')::boolean);
    return jsonb_build_object('ok', true);

  when 'create_role' then
    if coalesce(trim(a->>'name'), '') = '' then raise exception '"name" is required'; end if;
    insert into roles (org_id, name, color, description)
    values (v_org, trim(a->>'name'), coalesce(nullif(a->>'color', ''), '#0A84FF'), nullif(a->>'description', ''))
    returning id into v_id;
    return jsonb_build_object('created_role', trim(a->>'name'));

  else
    raise exception 'Unknown tool "%"', p_tool;
  end case;
end $$;

revoke execute on function public.mcp_call(text, text, jsonb) from public;
grant execute on function public.mcp_call(text, text, jsonb) to anon, authenticated;
revoke execute on function public.create_mcp_token(uuid, text), public.revoke_mcp_token(uuid) from public, anon;
grant execute on function public.create_mcp_token(uuid, text), public.revoke_mcp_token(uuid) to authenticated;
