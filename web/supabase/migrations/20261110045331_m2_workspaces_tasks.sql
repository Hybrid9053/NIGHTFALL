-- =============================================================================
-- NIGHTFALL M2 — Workspaces, lists, tasks, audit
-- docs/DATABASE_SCHEMA.md §M2 · docs/SECURITY_REQUIREMENTS.md §3–§4 · D-016..D-020
--
-- Security model
--   * Access to everything inside a workspace is decided by ONE helper:
--       app.is_member(workspace_id, min_role)   (viewer < editor < owner)
--     and writes additionally require the workspace to be active (app.can_write).
--   * Deleted workspaces (in "Recently deleted") are invisible to members; only the
--     owner can still see them, to restore or permanently delete them.
--   * Membership rows cannot be created/changed by users in M2 (owner row is added by
--     trigger). Nobody can add themselves to someone else's workspace.
--   * Composite foreign keys make cross-workspace links impossible (task → list).
--   * Column privileges: owner_id / created_by / audit fields cannot be written by users.
-- =============================================================================

create schema if not exists app;
grant usage on schema app to authenticated;

create type public.workspace_role   as enum ('viewer', 'editor', 'owner');   -- ordered
create type public.workspace_status as enum ('active', 'archived');
create type public.task_priority    as enum ('low', 'normal', 'high');
create type public.task_status      as enum ('todo', 'done');

-- -----------------------------------------------------------------------------
-- workspaces
-- -----------------------------------------------------------------------------
create table public.workspaces (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references public.profiles (id) on delete cascade,
  name             text not null check (char_length(btrim(name)) between 1 and 60),
  description      text check (description is null or char_length(description) <= 500),
  starter          text not null default 'blank'
                   check (starter in ('personal', 'school', 'university', 'teaching', 'business', 'blank')),
  starter_version  smallint not null default 1,
  icon             text not null default 'square'
                   check (icon in ('home', 'pencil', 'graduation', 'book', 'store', 'square', 'briefcase', 'heart', 'star', 'leaf', 'user')),
  color            text not null default 'silver'
                   check (color in ('silver', 'sand', 'sage', 'sky', 'rose', 'lilac')),
  status           public.workspace_status not null default 'active',
  archived_at      timestamptz,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index workspaces_owner_live_idx on public.workspaces (owner_id) where deleted_at is null;

-- -----------------------------------------------------------------------------
-- workspace_members
-- -----------------------------------------------------------------------------
create table public.workspace_members (
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  role          public.workspace_role not null,
  created_at    timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

-- -----------------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER so policies can read memberships without
-- recursive RLS; empty search_path; identity always from auth.uid()).
-- -----------------------------------------------------------------------------
create function app.is_member(ws uuid, min_role public.workspace_role default 'viewer')
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and m.role >= min_role
      and w.deleted_at is null
  );
$$;

create function app.can_write(ws uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and m.role >= 'editor'
      and w.deleted_at is null
      and w.status = 'active'
  );
$$;

revoke all on function app.is_member(uuid, public.workspace_role) from public, anon;
revoke all on function app.can_write(uuid) from public, anon;
grant execute on function app.is_member(uuid, public.workspace_role) to authenticated;
grant execute on function app.can_write(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- workspace_lists (simple, user-editable task lists per workspace — D-019)
-- -----------------------------------------------------------------------------
create table public.workspace_lists (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 40),
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, workspace_id)
);
create index workspace_lists_ws_idx on public.workspace_lists (workspace_id, position);

-- -----------------------------------------------------------------------------
-- tasks
-- -----------------------------------------------------------------------------
create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  list_id       uuid,
  title         text not null check (char_length(btrim(title)) between 1 and 300),
  notes         text check (notes is null or char_length(notes) <= 5000),
  due_date      date,
  due_time      time,
  remind_at     timestamptz,                 -- stored now; delivery in a later milestone (D-020)
  priority      public.task_priority not null default 'normal',
  status        public.task_status   not null default 'todo',
  completed_at  timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- a task's list must belong to the SAME workspace (cross-workspace links impossible)
  foreign key (list_id, workspace_id)
    references public.workspace_lists (id, workspace_id) on delete set null (list_id),
  check (due_time is null or due_date is not null)
);
create index tasks_ws_status_due_idx on public.tasks (workspace_id, status, due_date);
create index tasks_list_idx on public.tasks (list_id) where list_id is not null;
create index tasks_completed_idx on public.tasks (workspace_id, completed_at) where status = 'done';

-- -----------------------------------------------------------------------------
-- audit_events (append-only; written only by SECURITY DEFINER triggers)
-- -----------------------------------------------------------------------------
create table public.audit_events (
  id            bigint generated always as identity primary key,
  actor_id      uuid references public.profiles (id) on delete set null,
  workspace_id  uuid,                         -- no FK: the record survives deletion
  action        text not null,
  target_type   text not null,
  target_id     uuid,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index audit_events_actor_idx on public.audit_events (actor_id, created_at desc);

-- =============================================================================
-- Triggers
-- =============================================================================

-- workspaces: integrity, limits, timestamps
create function public.workspaces_before_write()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.workspaces w where w.owner_id = new.owner_id and w.deleted_at is null) >= 50 then
      raise exception 'workspace limit reached' using errcode = '54000';
    end if;
  else
    if new.id is distinct from old.id or new.owner_id is distinct from old.owner_id
       or new.created_at is distinct from old.created_at or new.starter is distinct from old.starter then
      raise exception 'immutable workspace field' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  new.name := btrim(new.name);
  new.archived_at := case when new.status = 'archived' then coalesce(new.archived_at, now()) else null end;
  return new;
end;
$$;
create trigger workspaces_before_write before insert or update on public.workspaces
  for each row execute function public.workspaces_before_write();

-- owner membership row is created automatically and atomically
create function public.workspaces_add_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role) values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;
create trigger workspaces_add_owner after insert on public.workspaces
  for each row execute function public.workspaces_add_owner();

-- audit trail for workspace lifecycle
create function public.workspaces_audit()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  act text;
begin
  if tg_op = 'INSERT' then
    act := 'workspace.create';
  elsif tg_op = 'DELETE' then
    insert into public.audit_events (actor_id, workspace_id, action, target_type, target_id)
    values (actor, old.id, 'workspace.delete_permanently', 'workspace', old.id);
    return old;
  elsif new.deleted_at is not null and old.deleted_at is null then
    act := 'workspace.move_to_bin';
  elsif new.deleted_at is null and old.deleted_at is not null then
    act := 'workspace.restore';
  elsif new.status <> old.status then
    act := case when new.status = 'archived' then 'workspace.archive' else 'workspace.unarchive' end;
  elsif new.name <> old.name then
    act := 'workspace.rename';
  else
    return new; -- cosmetic changes (icon, colour, description) are not audited
  end if;
  insert into public.audit_events (actor_id, workspace_id, action, target_type, target_id)
  values (actor, new.id, act, 'workspace', new.id);
  return new;
end;
$$;
create trigger workspaces_audit after insert or update or delete on public.workspaces
  for each row execute function public.workspaces_audit();

-- lists: integrity, limits, timestamps
create function public.workspace_lists_before_write()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.workspace_lists l where l.workspace_id = new.workspace_id) >= 30 then
      raise exception 'list limit reached' using errcode = '54000';
    end if;
  else
    if new.workspace_id is distinct from old.workspace_id or new.id is distinct from old.id then
      raise exception 'immutable list field' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  new.name := btrim(new.name);
  return new;
end;
$$;
create trigger workspace_lists_before_write before insert or update on public.workspace_lists
  for each row execute function public.workspace_lists_before_write();

-- tasks: creator from the session, completion timestamp, timestamps
create function public.tasks_before_write()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.created_at := now();
  else
    if new.id is distinct from old.id or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'immutable task field' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  new.title := btrim(new.title);
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status = 'todo' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;
create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

revoke all on function public.workspaces_before_write()      from public, anon, authenticated;
revoke all on function public.workspaces_add_owner()         from public, anon, authenticated;
revoke all on function public.workspaces_audit()             from public, anon, authenticated;
revoke all on function public.workspace_lists_before_write() from public, anon, authenticated;
revoke all on function public.tasks_before_write()           from public, anon, authenticated;

-- =============================================================================
-- Atomic workspace creation (runs as the caller: RLS applies)
-- =============================================================================
create function public.create_workspace(
  p_name text,
  p_description text,
  p_starter text,
  p_icon text,
  p_color text,
  p_lists text[]
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  ws_id uuid;
  list_name text;
  pos integer := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if coalesce(array_length(p_lists, 1), 0) > 12 then
    raise exception 'too many lists' using errcode = '22023';
  end if;

  insert into public.workspaces (owner_id, name, description, starter, icon, color)
  values ((select auth.uid()), p_name, nullif(btrim(coalesce(p_description, '')), ''), p_starter, p_icon, p_color)
  returning id into ws_id;

  foreach list_name in array coalesce(p_lists, '{}') loop
    if char_length(btrim(list_name)) > 0 then
      insert into public.workspace_lists (workspace_id, name, position) values (ws_id, list_name, pos);
      pos := pos + 1;
    end if;
  end loop;

  return ws_id;
end;
$$;
revoke all on function public.create_workspace(text, text, text, text, text, text[]) from public, anon;
grant execute on function public.create_workspace(text, text, text, text, text, text[]) to authenticated;

-- =============================================================================
-- Privileges + Row Level Security
-- =============================================================================
revoke all on table public.workspaces, public.workspace_members, public.workspace_lists,
                    public.tasks, public.audit_events from public, anon, authenticated;

-- workspaces
grant select, delete on table public.workspaces to authenticated;
grant insert (owner_id, name, description, starter, icon, color) on table public.workspaces to authenticated;
grant update (name, description, icon, color, status, deleted_at) on table public.workspaces to authenticated;
alter table public.workspaces enable row level security;

create policy workspaces_select on public.workspaces for select to authenticated
  using (app.is_member(id) or owner_id = (select auth.uid()));   -- owner also sees own deleted ones
create policy workspaces_insert on public.workspaces for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy workspaces_update on public.workspaces for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy workspaces_delete on public.workspaces for delete to authenticated
  using (owner_id = (select auth.uid()) and deleted_at is not null);  -- must be in the bin first

-- workspace_members (read-only for users in M2)
grant select on table public.workspace_members to authenticated;
alter table public.workspace_members enable row level security;
create policy workspace_members_select on public.workspace_members for select to authenticated
  using (user_id = (select auth.uid()) or app.is_member(workspace_id));

-- workspace_lists
grant select, delete on table public.workspace_lists to authenticated;
grant insert (workspace_id, name, position) on table public.workspace_lists to authenticated;
grant update (name, position) on table public.workspace_lists to authenticated;
alter table public.workspace_lists enable row level security;
create policy workspace_lists_select on public.workspace_lists for select to authenticated
  using (app.is_member(workspace_id));
create policy workspace_lists_insert on public.workspace_lists for insert to authenticated
  with check (app.can_write(workspace_id));
create policy workspace_lists_update on public.workspace_lists for update to authenticated
  using (app.can_write(workspace_id)) with check (app.can_write(workspace_id));
create policy workspace_lists_delete on public.workspace_lists for delete to authenticated
  using (app.can_write(workspace_id));

-- tasks
grant select, delete on table public.tasks to authenticated;
grant insert (workspace_id, list_id, title, notes, due_date, due_time, remind_at, priority, status)
  on table public.tasks to authenticated;
grant update (workspace_id, list_id, title, notes, due_date, due_time, remind_at, priority, status)
  on table public.tasks to authenticated;
alter table public.tasks enable row level security;
create policy tasks_select on public.tasks for select to authenticated
  using (app.is_member(workspace_id));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (app.can_write(workspace_id));
create policy tasks_update on public.tasks for update to authenticated
  using (app.can_write(workspace_id)) with check (app.can_write(workspace_id));
create policy tasks_delete on public.tasks for delete to authenticated
  using (app.can_write(workspace_id));

-- audit_events (users may read their own trail; nobody can write or change it via the API)
grant select on table public.audit_events to authenticated;
alter table public.audit_events enable row level security;
create policy audit_events_select_own on public.audit_events for select to authenticated
  using (actor_id = (select auth.uid()));
