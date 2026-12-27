-- Dayflow: role-based team tasks, accountability, notifications, agent webhooks
begin;

create extension if not exists pg_net;
create extension if not exists pg_cron;

create type public.access_level as enum ('admin', 'manager', 'member');
create type public.task_status as enum ('todo', 'in_progress', 'submitted', 'approved', 'changes_requested');
create type public.task_priority as enum ('high', 'medium', 'low');
create type public.recurrence_type as enum ('none', 'daily', 'weekdays');
create type public.review_status as enum ('pending', 'approved', 'changes_requested');
create type public.extension_status as enum ('pending', 'approved', 'rejected');

-- ───────────── tables ─────────────
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  email text,
  created_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  timezone text not null default 'Asia/Dhaka',
  work_days int[] not null default '{0,1,2,3,4}',
  app_url text not null default 'https://dayflow-kineti-q.vercel.app',
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  color text not null default '#0A84FF',
  description text,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create table public.org_members (
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  access public.access_level not null default 'member',
  role_id uuid references public.roles on delete set null,
  active boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index org_members_user_idx on public.org_members (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  code text not null unique default encode(extensions.gen_random_bytes(5), 'hex'),
  role_id uuid references public.roles on delete set null,
  access public.access_level not null default 'member',
  email text,
  max_uses int default 25 check (max_uses is null or max_uses > 0),
  uses int not null default 0,
  expires_at timestamptz default (now() + interval '14 days'),
  revoked boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text,
  role_id uuid references public.roles on delete set null,
  assignee_id uuid references auth.users on delete set null,
  created_by uuid references auth.users on delete set null default auth.uid(),
  is_personal boolean not null default false,
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'todo',
  due_at timestamptz,
  planned_start timestamptz,
  planned_end timestamptz,
  requires_review boolean not null default true,
  reminder_minutes int not null default 30 check (reminder_minutes in (0, 5, 10, 15, 30, 60, 120)),
  -- recurring templates
  is_template boolean not null default false,
  recurrence public.recurrence_type not null default 'none',
  recurrence_until date,
  due_time time,
  plan_start_time time,
  plan_end_time time,
  parent_id uuid references public.tasks on delete cascade,
  instance_date date, -- instance day (or first day for templates)
  -- lifecycle
  started_at timestamptz,
  submitted_at timestamptz,
  completed_at timestamptz,
  was_late boolean not null default false,
  due_soon_notified boolean not null default false,
  overdue_notified boolean not null default false,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (planned_end is null or planned_start is null or planned_end > planned_start),
  check (not is_template or recurrence <> 'none'),
  unique (parent_id, instance_date)
);
create index tasks_org_idx on public.tasks (org_id, status);
create index tasks_assignee_idx on public.tasks (assignee_id);
create index tasks_role_idx on public.tasks (role_id);
create index tasks_due_idx on public.tasks (due_at) where status in ('todo', 'in_progress', 'changes_requested');

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks on delete cascade,
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  note text,
  links text[] not null default '{}',
  files jsonb not null default '[]',
  is_late boolean not null default false,
  late_by_minutes int,
  late_reason_category text,
  late_reason text,
  review_status public.review_status not null default 'pending',
  review_note text,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index submissions_task_idx on public.submissions (task_id);
create index submissions_org_idx on public.submissions (org_id, review_status);

create table public.extension_requests (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks on delete cascade,
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  current_due_at timestamptz,
  requested_due_at timestamptz not null,
  reason text not null,
  status public.extension_status not null default 'pending',
  decision_note text,
  decided_by uuid references auth.users on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index extension_requests_org_idx on public.extension_requests (org_id, status);

create table public.task_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations on delete cascade,
  task_id uuid references public.tasks on delete cascade,
  actor_id uuid references auth.users on delete set null,
  type text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index task_events_task_idx on public.task_events (task_id, created_at);
create index task_events_org_idx on public.task_events (org_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  type text not null,
  title text not null,
  body text,
  task_id uuid references public.tasks on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.webhooks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null default 'AI agent',
  url text not null check (url ~ '^https://'),
  secret text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  events text[] not null default '{task.created,task.assigned,task.available,task.due_soon,task.overdue,task.submitted,extension.requested}',
  active boolean not null default true,
  last_called_at timestamptz,
  last_request_id bigint,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

-- ───────────── helper functions ─────────────
create or replace function public.my_access(p_org uuid) returns public.access_level
language sql stable security definer set search_path = public as $$
  select access from org_members where org_id = p_org and user_id = auth.uid() and active
$$;
create or replace function public.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from org_members where org_id = p_org and user_id = auth.uid() and active)
$$;
create or replace function public.is_manager(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_access(p_org) in ('admin', 'manager'), false)
$$;
create or replace function public.is_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_access(p_org) = 'admin', false)
$$;
create or replace function public.my_role(p_org uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select role_id from org_members where org_id = p_org and user_id = auth.uid() and active
$$;
create or replace function public.shares_org(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from org_members a join org_members b on a.org_id = b.org_id
    where a.user_id = auth.uid() and a.active and b.user_id = p_user)
$$;

create or replace function public.log_event(p_org uuid, p_task uuid, p_type text, p_data jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into task_events (org_id, task_id, actor_id, type, data)
  values (p_org, p_task, auth.uid(), p_type, coalesce(p_data, '{}'))
$$;
create or replace function public.notify_user(p_org uuid, p_user uuid, p_type text, p_title text, p_body text, p_task uuid)
returns void language sql security definer set search_path = public as $$
  insert into notifications (org_id, user_id, type, title, body, task_id)
  select p_org, p_user, p_type, p_title, p_body, p_task where p_user is not null
$$;
create or replace function public.notify_managers(p_org uuid, p_type text, p_title text, p_body text, p_task uuid, p_except uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into notifications (org_id, user_id, type, title, body, task_id)
  select p_org, user_id, p_type, p_title, p_body, p_task from org_members
  where org_id = p_org and active and access in ('admin', 'manager') and user_id is distinct from p_except
$$;
create or replace function public.notify_role(p_org uuid, p_role uuid, p_type text, p_title text, p_body text, p_task uuid, p_except uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into notifications (org_id, user_id, type, title, body, task_id)
  select p_org, user_id, p_type, p_title, p_body, p_task from org_members
  where org_id = p_org and role_id = p_role and active and user_id is distinct from p_except
$$;

-- ───────────── triggers ─────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.tasks_validate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from org_members where org_id = new.org_id and user_id = new.assignee_id) then
    raise exception 'ASSIGNEE_NOT_IN_WORKSPACE';
  end if;
  if new.role_id is not null and not exists (select 1 from roles where id = new.role_id and org_id = new.org_id) then
    raise exception 'ROLE_NOT_IN_WORKSPACE';
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.due_at is distinct from old.due_at then
      new.due_soon_notified := false;
      new.overdue_notified := false;
    end if;
  end if;
  return new;
end $$;
create trigger tasks_validate before insert or update on public.tasks
  for each row execute function public.tasks_validate();

create or replace function public.tasks_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_actor uuid := auth.uid();
begin
  if new.is_template then
    if not new.is_personal then
      perform log_event(new.org_id, new.id, 'template.created', jsonb_build_object('recurrence', new.recurrence));
    end if;
    perform generate_recurring_instances(new.id);
    return new;
  end if;
  if new.is_personal then return new; end if;
  perform log_event(new.org_id, new.id, 'task.created',
    jsonb_build_object('assignee_id', new.assignee_id, 'role_id', new.role_id, 'due_at', new.due_at));
  if new.assignee_id is not null then
    if new.assignee_id is distinct from v_actor then
      perform notify_user(new.org_id, new.assignee_id, 'task.assigned', 'New task assigned', new.title, new.id);
    end if;
  elsif new.role_id is not null then
    perform log_event(new.org_id, new.id, 'task.available', jsonb_build_object('role_id', new.role_id));
    perform notify_role(new.org_id, new.role_id, 'task.available', 'New task available', new.title, new.id, v_actor);
  end if;
  return new;
end $$;
create trigger tasks_after_insert after insert on public.tasks
  for each row execute function public.tasks_after_insert();

create or replace function public.tasks_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_personal or new.is_template then return new; end if;
  if new.assignee_id is distinct from old.assignee_id and new.assignee_id is not null
     and new.assignee_id is distinct from auth.uid() then
    perform log_event(new.org_id, new.id, 'task.assigned', jsonb_build_object('assignee_id', new.assignee_id));
    perform notify_user(new.org_id, new.assignee_id, 'task.assigned', 'Task assigned to you', new.title, new.id);
  end if;
  if new.due_at is distinct from old.due_at and coalesce(current_setting('dayflow.skip_due_notice', true), '') <> '1'
     and new.assignee_id is not null and new.assignee_id is distinct from auth.uid() then
    perform log_event(new.org_id, new.id, 'task.deadline_changed', jsonb_build_object('from', old.due_at, 'to', new.due_at));
    perform notify_user(new.org_id, new.assignee_id, 'task.deadline_changed', 'Deadline changed', new.title, new.id);
  end if;
  return new;
end $$;
create trigger tasks_after_update after update on public.tasks
  for each row execute function public.tasks_after_update();

-- Outgoing webhooks for AI agents / automations (fires server-side, app need not be open)
create or replace function public.dispatch_webhooks() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  w record; v_payload jsonb; v_task jsonb; v_org jsonb; v_actor jsonb; v_req bigint; v_app text;
begin
  if not exists (select 1 from webhooks where org_id = new.org_id and active
                 and (new.type = any (events) or '*' = any (events))) then
    return new;
  end if;
  select jsonb_build_object('id', o.id, 'name', o.name), o.app_url into v_org, v_app
  from organizations o where o.id = new.org_id;
  if new.task_id is not null then
    select jsonb_build_object(
      'id', t.id, 'title', t.title, 'description', t.description, 'status', t.status,
      'priority', t.priority, 'due_at', t.due_at, 'is_personal', t.is_personal,
      'role', case when r.id is null then null else jsonb_build_object('id', r.id, 'name', r.name) end,
      'assignee', case when p.id is null then null else jsonb_build_object('id', p.id, 'name', p.full_name, 'email', p.email) end,
      'url', v_app || '/?task=' || t.id)
    into v_task
    from tasks t left join roles r on r.id = t.role_id left join profiles p on p.id = t.assignee_id
    where t.id = new.task_id;
    if coalesce((v_task ->> 'is_personal')::boolean, false) then return new; end if;
  end if;
  select jsonb_build_object('id', p.id, 'name', p.full_name, 'email', p.email) into v_actor
  from profiles p where p.id = new.actor_id;
  v_payload := jsonb_build_object('event', new.type, 'event_id', new.id, 'occurred_at', new.created_at,
    'workspace', v_org, 'task', v_task, 'actor', v_actor, 'data', new.data);
  for w in select * from webhooks where org_id = new.org_id and active
           and (new.type = any (events) or '*' = any (events)) loop
    select net.http_post(
      url := w.url, body := v_payload,
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || w.secret,
                                    'X-Dayflow-Event', new.type, 'User-Agent', 'Dayflow-Webhooks/1.0'),
      timeout_milliseconds := 8000) into v_req;
    update webhooks set last_called_at = now(), last_request_id = v_req where id = w.id;
  end loop;
  return new;
end $$;
create trigger task_events_dispatch after insert on public.task_events
  for each row execute function public.dispatch_webhooks();

-- ───────────── RPCs ─────────────
create or replace function public.create_organization(p_name text, p_app_url text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;
  insert into organizations (name, created_by, app_url)
  values (trim(p_name), v_uid, coalesce(nullif(trim(p_app_url), ''), 'https://dayflow-kineti-q.vercel.app'))
  returning id into v_org;
  insert into org_members (org_id, user_id, access) values (v_org, v_uid, 'admin');
  insert into roles (org_id, name, color) values (v_org, 'General', '#8E8E93');
  return v_org;
end $$;

create or replace function public.invite_preview(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('workspace', o.name, 'role', r.name, 'access', i.access,
    'valid', not i.revoked and (i.expires_at is null or i.expires_at > now()) and (i.max_uses is null or i.uses < i.max_uses))
  from invites i join organizations o on o.id = i.org_id left join roles r on r.id = i.role_id
  where i.code = lower(trim(p_code))
$$;

create or replace function public.accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv invites; v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_inv from invites where code = lower(trim(p_code)) for update;
  if not found or v_inv.revoked then raise exception 'INVITE_INVALID'; end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then raise exception 'INVITE_EXPIRED'; end if;
  if v_inv.max_uses is not null and v_inv.uses >= v_inv.max_uses then raise exception 'INVITE_USED_UP'; end if;
  select email into v_email from auth.users where id = v_uid;
  if v_inv.email is not null and lower(v_inv.email) <> lower(coalesce(v_email, '')) then
    raise exception 'INVITE_EMAIL_MISMATCH';
  end if;
  if exists (select 1 from org_members where org_id = v_inv.org_id and user_id = v_uid) then
    return v_inv.org_id;
  end if;
  insert into org_members (org_id, user_id, access, role_id) values (v_inv.org_id, v_uid, v_inv.access, v_inv.role_id);
  update invites set uses = uses + 1 where id = v_inv.id;
  select full_name into v_name from profiles where id = v_uid;
  perform log_event(v_inv.org_id, null, 'member.joined', jsonb_build_object('user_id', v_uid, 'name', v_name, 'role_id', v_inv.role_id));
  perform notify_managers(v_inv.org_id, 'member.joined', 'New team member', coalesce(v_name, 'Someone') || ' joined the workspace', null, v_uid);
  return v_inv.org_id;
end $$;

create or replace function public.update_member(p_org uuid, p_user uuid, p_access public.access_level default null,
  p_role uuid default null, p_clear_role boolean default false, p_active boolean default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_current public.access_level;
begin
  if not is_admin(p_org) then raise exception 'FORBIDDEN'; end if;
  select access into v_current from org_members where org_id = p_org and user_id = p_user;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_current = 'admin' and ((p_access is not null and p_access <> 'admin') or p_active = false)
     and (select count(*) from org_members where org_id = p_org and access = 'admin' and active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  if p_role is not null and not exists (select 1 from roles where id = p_role and org_id = p_org) then
    raise exception 'ROLE_NOT_IN_WORKSPACE';
  end if;
  update org_members set
    access = coalesce(p_access, access),
    role_id = case when p_clear_role then null else coalesce(p_role, role_id) end,
    active = coalesce(p_active, active)
  where org_id = p_org and user_id = p_user;
  perform log_event(p_org, null, 'member.updated',
    jsonb_build_object('user_id', p_user, 'access', p_access, 'role_id', p_role, 'active', p_active));
end $$;

create or replace function public.claim_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task for update;
  if not found or not is_member(t.org_id) then raise exception 'NOT_FOUND'; end if;
  if t.is_template or t.is_personal then raise exception 'NOT_CLAIMABLE'; end if;
  if t.assignee_id is not null then raise exception 'ALREADY_TAKEN'; end if;
  if t.role_id is distinct from my_role(t.org_id) and not is_manager(t.org_id) then raise exception 'FORBIDDEN'; end if;
  update tasks set assignee_id = auth.uid() where id = p_task;
  perform log_event(t.org_id, t.id, 'task.claimed', '{}');
end $$;

create or replace function public.start_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not ((t.is_personal and t.created_by = auth.uid()) or (not t.is_personal and t.assignee_id = auth.uid())) then
    raise exception 'FORBIDDEN';
  end if;
  if t.status not in ('todo', 'changes_requested') then raise exception 'INVALID_STATUS'; end if;
  update tasks set status = 'in_progress', started_at = coalesce(started_at, now()) where id = p_task;
  if not t.is_personal then perform log_event(t.org_id, t.id, 'task.started', '{}'); end if;
end $$;

create or replace function public.submit_task(p_task uuid, p_note text default null, p_links text[] default '{}',
  p_files jsonb default '[]', p_late_category text default null, p_late_reason text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare t tasks; v_late boolean; v_late_by int; v_sub uuid; v_final public.task_status; v_name text;
begin
  select * into t from tasks where id = p_task for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not ((t.is_personal and t.created_by = auth.uid()) or (not t.is_personal and t.assignee_id = auth.uid())) then
    raise exception 'FORBIDDEN';
  end if;
  if t.status not in ('todo', 'in_progress', 'changes_requested') then raise exception 'INVALID_STATUS'; end if;
  v_late := t.due_at is not null and now() > t.due_at;
  v_late_by := case when v_late then floor(extract(epoch from now() - t.due_at) / 60)::int end;
  if v_late and not t.is_personal and (coalesce(trim(p_late_category), '') = '' or length(trim(coalesce(p_late_reason, ''))) < 10) then
    raise exception 'LATE_REASON_REQUIRED';
  end if;
  v_final := case when t.requires_review and not t.is_personal then 'submitted' else 'approved' end;
  insert into submissions (task_id, org_id, user_id, note, links, files, is_late, late_by_minutes,
                           late_reason_category, late_reason, review_status)
  values (t.id, t.org_id, auth.uid(), nullif(trim(p_note), ''), coalesce(p_links, '{}'), coalesce(p_files, '[]'),
          v_late, v_late_by, case when v_late then trim(p_late_category) end, case when v_late then trim(p_late_reason) end,
          case when v_final = 'submitted' then 'pending' else 'approved' end::public.review_status)
  returning id into v_sub;
  update tasks set status = v_final, submitted_at = now(),
    completed_at = case when v_final = 'approved' then now() end,
    was_late = was_late or v_late, started_at = coalesce(started_at, now())
  where id = t.id;
  if not t.is_personal then
    perform log_event(t.org_id, t.id, 'task.submitted', jsonb_build_object(
      'submission_id', v_sub, 'late', v_late, 'late_by_minutes', v_late_by,
      'late_reason_category', p_late_category, 'late_reason', p_late_reason, 'needs_review', v_final = 'submitted'));
    select full_name into v_name from profiles where id = auth.uid();
    perform notify_managers(t.org_id, 'task.submitted',
      case when v_late then 'Late submission' else 'Task submitted' end,
      coalesce(v_name, 'Someone') || ': ' || t.title, t.id, auth.uid());
  end if;
  return v_sub;
end $$;

create or replace function public.review_submission(p_submission uuid, p_approve boolean, p_note text default null,
  p_new_due timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
declare s submissions; t tasks;
begin
  select * into s from submissions where id = p_submission for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not is_manager(s.org_id) then raise exception 'FORBIDDEN'; end if;
  if s.review_status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;
  if not p_approve and length(trim(coalesce(p_note, ''))) < 3 then raise exception 'NOTE_REQUIRED'; end if;
  update submissions set
    review_status = case when p_approve then 'approved' else 'changes_requested' end::public.review_status,
    review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
  where id = s.id;
  perform set_config('dayflow.skip_due_notice', '1', true);
  update tasks set
    status = case when p_approve then 'approved' else 'changes_requested' end::public.task_status,
    completed_at = case when p_approve then now() end,
    due_at = case when not p_approve and p_new_due is not null then p_new_due else due_at end
  where id = s.task_id returning * into t;
  perform set_config('dayflow.skip_due_notice', '', true);
  perform log_event(t.org_id, t.id, case when p_approve then 'task.approved' else 'task.changes_requested' end,
    jsonb_build_object('submission_id', s.id, 'note', p_note, 'new_due_at', p_new_due));
  perform notify_user(t.org_id, s.user_id,
    case when p_approve then 'task.approved' else 'task.changes_requested' end,
    case when p_approve then 'Submission approved' else 'Changes requested' end,
    t.title || coalesce(' — ' || nullif(trim(p_note), ''), ''), t.id);
end $$;

create or replace function public.request_extension(p_task uuid, p_new_due timestamptz, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t tasks; v_id uuid; v_name text;
begin
  select * into t from tasks where id = p_task;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.is_personal or t.assignee_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if t.status not in ('todo', 'in_progress', 'changes_requested') then raise exception 'INVALID_STATUS'; end if;
  if length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'REASON_REQUIRED'; end if;
  if p_new_due <= greatest(coalesce(t.due_at, now()), now()) then raise exception 'NEW_DUE_TOO_EARLY'; end if;
  if exists (select 1 from extension_requests where task_id = p_task and status = 'pending') then
    raise exception 'ALREADY_PENDING';
  end if;
  insert into extension_requests (task_id, org_id, user_id, current_due_at, requested_due_at, reason)
  values (t.id, t.org_id, auth.uid(), t.due_at, p_new_due, trim(p_reason)) returning id into v_id;
  perform log_event(t.org_id, t.id, 'extension.requested',
    jsonb_build_object('request_id', v_id, 'from', t.due_at, 'to', p_new_due, 'reason', p_reason));
  select full_name into v_name from profiles where id = auth.uid();
  perform notify_managers(t.org_id, 'extension.requested', 'More time requested',
    coalesce(v_name, 'Someone') || ': ' || t.title, t.id, auth.uid());
  return v_id;
end $$;

create or replace function public.decide_extension(p_request uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r extension_requests; t tasks;
begin
  select * into r from extension_requests where id = p_request for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not is_manager(r.org_id) then raise exception 'FORBIDDEN'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  update extension_requests set status = case when p_approve then 'approved' else 'rejected' end::public.extension_status,
    decision_note = nullif(trim(p_note), ''), decided_by = auth.uid(), decided_at = now()
  where id = r.id;
  select * into t from tasks where id = r.task_id;
  if p_approve then
    perform set_config('dayflow.skip_due_notice', '1', true);
    update tasks set due_at = r.requested_due_at where id = r.task_id;
    perform set_config('dayflow.skip_due_notice', '', true);
  end if;
  perform log_event(r.org_id, r.task_id, case when p_approve then 'extension.approved' else 'extension.rejected' end,
    jsonb_build_object('request_id', r.id, 'to', r.requested_due_at, 'note', p_note));
  perform notify_user(r.org_id, r.user_id, case when p_approve then 'extension.approved' else 'extension.rejected' end,
    case when p_approve then 'Extra time approved' else 'Extra time declined' end,
    t.title || coalesce(' — ' || nullif(trim(p_note), ''), ''), r.task_id);
end $$;

create or replace function public.plan_task(p_task uuid, p_start timestamptz, p_end timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not ((t.is_personal and t.created_by = auth.uid()) or t.assignee_id = auth.uid() or is_manager(t.org_id)) then
    raise exception 'FORBIDDEN';
  end if;
  if (p_start is null) <> (p_end is null) or (p_start is not null and p_end <= p_start) then
    raise exception 'INVALID_TIME';
  end if;
  update tasks set planned_start = p_start, planned_end = p_end where id = p_task;
end $$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids))
$$;

create or replace function public.test_webhook(p_webhook uuid) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare w webhooks; v_req bigint; v_org jsonb;
begin
  select * into w from webhooks where id = p_webhook;
  if not found or not is_admin(w.org_id) then raise exception 'FORBIDDEN'; end if;
  select jsonb_build_object('id', id, 'name', name) into v_org from organizations where id = w.org_id;
  select net.http_post(url := w.url,
    body := jsonb_build_object('event', 'webhook.test', 'occurred_at', now(), 'workspace', v_org,
                               'data', jsonb_build_object('message', 'Dayflow webhook test')),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || w.secret,
                                  'X-Dayflow-Event', 'webhook.test', 'User-Agent', 'Dayflow-Webhooks/1.0'),
    timeout_milliseconds := 8000) into v_req;
  update webhooks set last_called_at = now(), last_request_id = v_req where id = w.id;
  return v_req;
end $$;

create or replace function public.webhook_status(p_org uuid)
returns table (webhook_id uuid, last_called_at timestamptz, status_code int, error text)
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin(p_org) then raise exception 'FORBIDDEN'; end if;
  return query
    select w.id, w.last_called_at, r.status_code, r.error_msg
    from webhooks w left join net._http_response r on r.id = w.last_request_id
    where w.org_id = p_org;
end $$;

-- recurring templates → daily instances (idempotent)
create or replace function public.generate_recurring_instances(p_template uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare tpl record; v_day date; v_count int := 0; v_dow int; v_rows int;
begin
  for tpl in
    select t.*, o.timezone as org_tz, o.work_days as org_work_days
    from tasks t join organizations o on o.id = t.org_id
    where t.is_template and t.recurrence <> 'none' and (p_template is null or t.id = p_template)
  loop
    v_day := (now() at time zone tpl.org_tz)::date;
    continue when tpl.recurrence_until is not null and v_day > tpl.recurrence_until;
    continue when tpl.instance_date is not null and v_day < tpl.instance_date;
    v_dow := extract(dow from v_day)::int;
    continue when tpl.recurrence = 'weekdays' and not (v_dow = any (tpl.org_work_days));
    insert into tasks (org_id, title, description, role_id, assignee_id, created_by, is_personal, priority,
                       due_at, planned_start, planned_end, requires_review, reminder_minutes, parent_id, instance_date)
    values (tpl.org_id, tpl.title, tpl.description, tpl.role_id, tpl.assignee_id, tpl.created_by, tpl.is_personal,
            tpl.priority,
            case when tpl.due_time is not null then (v_day + tpl.due_time) at time zone tpl.org_tz end,
            case when tpl.plan_start_time is not null and tpl.plan_end_time is not null then (v_day + tpl.plan_start_time) at time zone tpl.org_tz end,
            case when tpl.plan_start_time is not null and tpl.plan_end_time is not null then (v_day + tpl.plan_end_time) at time zone tpl.org_tz end,
            tpl.requires_review, tpl.reminder_minutes, tpl.id, v_day)
    on conflict (parent_id, instance_date) do nothing;
    get diagnostics v_rows = row_count;
    v_count := v_count + v_rows;
  end loop;
  return v_count;
end $$;

-- deadline watcher: due-soon reminders + overdue accountability (runs every 5 min)
create or replace function public.check_deadlines() returns void
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  for t in
    select * from tasks
    where not is_template and not is_personal and due_at is not null and reminder_minutes > 0
      and status in ('todo', 'in_progress', 'changes_requested') and not due_soon_notified
      and due_at > now() and due_at <= now() + make_interval(mins => reminder_minutes)
    for update skip locked
  loop
    update tasks set due_soon_notified = true where id = t.id;
    insert into task_events (org_id, task_id, type, data)
    values (t.org_id, t.id, 'task.due_soon',
            jsonb_build_object('due_at', t.due_at, 'minutes_left', ceil(extract(epoch from t.due_at - now()) / 60)));
    if t.assignee_id is not null then
      perform notify_user(t.org_id, t.assignee_id, 'task.due_soon', 'Due soon', t.title, t.id);
    elsif t.role_id is not null then
      perform notify_role(t.org_id, t.role_id, 'task.due_soon', 'Due soon (unclaimed)', t.title, t.id, null);
    end if;
  end loop;

  for t in
    select * from tasks
    where not is_template and not is_personal and due_at is not null and due_at < now()
      and status in ('todo', 'in_progress', 'changes_requested') and not overdue_notified
    for update skip locked
  loop
    update tasks set overdue_notified = true, due_soon_notified = true where id = t.id;
    insert into task_events (org_id, task_id, type, data)
    values (t.org_id, t.id, 'task.overdue', jsonb_build_object('due_at', t.due_at, 'assignee_id', t.assignee_id));
    if t.assignee_id is not null then
      perform notify_user(t.org_id, t.assignee_id, 'task.overdue', 'Overdue — a reason is required', t.title, t.id);
    end if;
    perform notify_managers(t.org_id, 'task.overdue', 'Task overdue', t.title, t.id, null);
  end loop;
end $$;

-- ───────────── row-level security ─────────────
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.roles enable row level security;
alter table public.org_members enable row level security;
alter table public.invites enable row level security;
alter table public.tasks enable row level security;
alter table public.submissions enable row level security;
alter table public.extension_requests enable row level security;
alter table public.task_events enable row level security;
alter table public.notifications enable row level security;
alter table public.webhooks enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_org(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy orgs_select on public.organizations for select to authenticated using (public.is_member(id));
create policy orgs_update on public.organizations for update to authenticated
  using (public.is_admin(id)) with check (public.is_admin(id));

create policy roles_select on public.roles for select to authenticated using (public.is_member(org_id));
create policy roles_insert on public.roles for insert to authenticated with check (public.is_admin(org_id));
create policy roles_update on public.roles for update to authenticated
  using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy roles_delete on public.roles for delete to authenticated using (public.is_admin(org_id));

create policy members_select on public.org_members for select to authenticated using (public.is_member(org_id));

create policy invites_select on public.invites for select to authenticated using (public.is_admin(org_id));
create policy invites_insert on public.invites for insert to authenticated with check (public.is_admin(org_id));
create policy invites_update on public.invites for update to authenticated
  using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy invites_delete on public.invites for delete to authenticated using (public.is_admin(org_id));

create policy tasks_select on public.tasks for select to authenticated using (
  public.is_member(org_id) and (
    case when is_personal then created_by = auth.uid()
    else public.is_manager(org_id) or assignee_id = auth.uid() or created_by = auth.uid()
      or (not is_template and assignee_id is null and role_id is not null and role_id = public.my_role(org_id))
    end));
create policy tasks_insert on public.tasks for insert to authenticated with check (
  created_by = auth.uid() and (
    (not is_personal and public.is_manager(org_id))
    or (is_personal and public.is_member(org_id) and assignee_id = auth.uid() and role_id is null)));
create policy tasks_update on public.tasks for update to authenticated
  using (case when is_personal then created_by = auth.uid() else public.is_manager(org_id) end)
  with check (case when is_personal then created_by = auth.uid() and assignee_id = auth.uid()
              else public.is_manager(org_id) end);
create policy tasks_delete on public.tasks for delete to authenticated
  using (case when is_personal then created_by = auth.uid() else public.is_manager(org_id) end);

create policy submissions_select on public.submissions for select to authenticated
  using (user_id = auth.uid() or public.is_manager(org_id));
create policy extensions_select on public.extension_requests for select to authenticated
  using (user_id = auth.uid() or public.is_manager(org_id));
create policy events_select on public.task_events for select to authenticated using (
  public.is_manager(org_id) or actor_id = auth.uid()
  or (task_id is not null and exists (select 1 from public.tasks t where t.id = task_id)));
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy webhooks_select on public.webhooks for select to authenticated using (public.is_admin(org_id));
create policy webhooks_insert on public.webhooks for insert to authenticated with check (public.is_admin(org_id));
create policy webhooks_update on public.webhooks for update to authenticated
  using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy webhooks_delete on public.webhooks for delete to authenticated using (public.is_admin(org_id));

-- ───────────── grants ─────────────
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.my_access(uuid), public.is_member(uuid), public.is_manager(uuid), public.is_admin(uuid),
  public.my_role(uuid), public.shares_org(uuid), public.create_organization(text, text), public.invite_preview(text),
  public.accept_invite(text), public.update_member(uuid, uuid, public.access_level, uuid, boolean, boolean),
  public.claim_task(uuid), public.start_task(uuid), public.submit_task(uuid, text, text[], jsonb, text, text),
  public.review_submission(uuid, boolean, text, timestamptz), public.request_extension(uuid, timestamptz, text),
  public.decide_extension(uuid, boolean, text), public.plan_task(uuid, timestamptz, timestamptz),
  public.mark_notifications_read(uuid[]), public.test_webhook(uuid), public.webhook_status(uuid)
  to authenticated;
grant execute on function public.invite_preview(text) to anon;

-- ───────────── realtime ─────────────
alter publication supabase_realtime add table public.tasks, public.notifications, public.submissions,
  public.extension_requests, public.org_members, public.roles;

-- ───────────── storage for submission files ─────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('submissions', 'submissions', false, 10485760) on conflict (id) do nothing;
create policy "submissions_read" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "submissions_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ───────────── scheduled jobs ─────────────
select cron.schedule('dayflow-deadlines', '*/5 * * * *', 'select public.check_deadlines()');
select cron.schedule('dayflow-recurring', '7 * * * *', 'select public.generate_recurring_instances()');

commit;
