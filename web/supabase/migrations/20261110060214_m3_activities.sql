-- =============================================================================
-- NIGHTFALL M3 — Unified activities (task · reminder · event · deadline · goal)
-- Evolves the M2 `tasks` table IN PLACE (rename, no data loss, no duplicate structure).
--
-- Also fixes an M2 defect: deleting a user who had created tasks failed, because the
-- `created_by ... on delete set null` FK action was blocked by the integrity trigger.
-- Ownership is now `owner_id ... on delete cascade` (account deletion removes the
-- owner's activities) and the trigger no longer fights FK actions.
--
-- Access model
--   * Personal activity (workspace_id IS NULL): only its owner can read/write it.
--   * Workspace activity: members can read (app.is_member); editors/owners of an ACTIVE
--     workspace can write (app.can_write) — same rules as M2.
--   * owner_id always comes from the session (trigger), never from the client.
--
-- Times: activity_date + start_time/end_time are wall-clock values in the activity's
-- `time_zone` (copied from the creator's profile). remind_at is an absolute instant.
-- =============================================================================

-- ------------------------------------------------------------------ rename --
alter table public.tasks rename to activities;
alter index public.tasks_ws_status_due_idx rename to activities_ws_status_date_idx;
alter index public.tasks_list_idx rename to activities_list_idx;
alter index public.tasks_completed_idx rename to activities_completed_idx;
alter table public.activities rename constraint tasks_pkey to activities_pkey;
alter table public.activities rename constraint tasks_title_check to activities_title_check;
alter table public.activities rename constraint tasks_notes_check to activities_notes_check;
alter table public.activities rename constraint tasks_check to activities_time_needs_date;
alter table public.activities rename constraint tasks_workspace_id_fkey to activities_workspace_id_fkey;
alter table public.activities rename constraint tasks_list_id_workspace_id_fkey to activities_list_same_workspace_fkey;

alter type public.task_status rename to activity_status;
alter type public.activity_status add value if not exists 'in_progress' before 'done';
alter type public.activity_status add value if not exists 'cancelled';
alter type public.task_priority rename to activity_priority;
alter type public.activity_priority add value if not exists 'urgent';

create type public.activity_type  as enum ('task', 'reminder', 'event', 'deadline', 'goal');
create type public.repeat_rule    as enum ('none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly');
create type public.reminder_state as enum ('none', 'scheduled', 'delivered', 'dismissed');

-- old trigger + policies are replaced below
drop trigger tasks_before_write on public.activities;
drop function public.tasks_before_write();
drop policy tasks_select on public.activities;
drop policy tasks_insert on public.activities;
drop policy tasks_update on public.activities;
drop policy tasks_delete on public.activities;

-- ----------------------------------------------------------------- columns --
alter table public.activities rename column due_date   to activity_date;
alter table public.activities rename column due_time   to start_time;
alter table public.activities rename column created_by to owner_id;

alter table public.activities drop constraint tasks_created_by_fkey;
update public.activities a set owner_id = w.owner_id
  from public.workspaces w where a.owner_id is null and w.id = a.workspace_id;
alter table public.activities alter column owner_id set not null;
alter table public.activities
  add constraint activities_owner_id_fkey foreign key (owner_id) references public.profiles (id) on delete cascade;

alter table public.activities alter column workspace_id drop not null;   -- personal activities

alter table public.activities
  add column type                  public.activity_type  not null default 'task',
  add column end_time              time,
  add column time_zone             text not null default 'Africa/Dar_es_Salaam',
  add column repeat                public.repeat_rule    not null default 'none',
  add column repeat_until          date,
  add column completed_count       integer not null default 0,
  add column last_completed_at     timestamptz,
  add column reminder_state        public.reminder_state not null default 'none',
  add column reminder_delivered_at timestamptz,
  add column reminder_dismissed_at timestamptz;

-- existing rows: creator's timezone, reminders become "scheduled"
update public.activities a set time_zone = p.timezone from public.profiles p where p.id = a.owner_id;
update public.activities set reminder_state = 'scheduled' where remind_at is not null;

alter table public.activities
  add constraint activities_end_after_start check (end_time is null or (start_time is not null and end_time > start_time)),
  add constraint activities_repeat_needs_date check (repeat = 'none' or activity_date is not null),
  add constraint activities_repeat_until_valid check (repeat_until is null or (repeat <> 'none' and repeat_until >= activity_date)),
  add constraint activities_list_needs_workspace check (list_id is null or workspace_id is not null),
  add constraint activities_time_zone_len check (char_length(time_zone) between 1 and 64),
  add constraint activities_reminder_consistent check ((remind_at is null) = (reminder_state = 'none')),
  add constraint activities_completed_count_nonneg check (completed_count >= 0);

create index activities_personal_idx on public.activities (owner_id, status, activity_date) where workspace_id is null;
create index activities_reminders_due_idx on public.activities (remind_at) where reminder_state = 'scheduled';
create index activities_date_idx on public.activities (activity_date);

-- ----------------------------------------------------------------- trigger --
create function public.activities_before_write()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- owner always from the session (the service role may set it explicitly, e.g. in tests)
    if (select auth.uid()) is not null then
      new.owner_id := (select auth.uid());
    end if;
    new.created_at := now();
  else
    if new.id is distinct from old.id or new.owner_id is distinct from old.owner_id
       or new.created_at is distinct from old.created_at then
      raise exception 'immutable activity field' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'invalid timezone: %', new.time_zone using errcode = '22023';
  end if;

  new.title := btrim(new.title);

  -- completion bookkeeping
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;

  -- reminder state machine: a new/changed reminder time is (re)scheduled
  if tg_op = 'INSERT' or new.remind_at is distinct from old.remind_at then
    new.reminder_state := case when new.remind_at is null then 'none'::public.reminder_state else 'scheduled'::public.reminder_state end;
    new.reminder_delivered_at := null;
    new.reminder_dismissed_at := null;
  elsif new.remind_at is null then
    new.reminder_state := 'none';
  end if;
  if new.reminder_state = 'delivered' and new.reminder_delivered_at is null then new.reminder_delivered_at := now(); end if;
  if new.reminder_state = 'dismissed' and new.reminder_dismissed_at is null then new.reminder_dismissed_at := now(); end if;

  return new;
end;
$$;
create trigger activities_before_write before insert or update on public.activities
  for each row execute function public.activities_before_write();
revoke all on function public.activities_before_write() from public, anon, authenticated;

-- ------------------------------------------------------------- recurrence --
-- Next date for a repeat rule (pure). Monthly on the 31st clamps to month end.
create function public.next_occurrence(d date, rule public.repeat_rule)
returns date
language plpgsql immutable set search_path = ''
as $$
declare n date;
begin
  case rule
    when 'daily' then return d + 1;
    when 'weekdays' then
      n := d + 1;
      while extract(isodow from n) in (6, 7) loop n := n + 1; end loop;
      return n;
    when 'weekly' then return d + 7;
    when 'monthly' then return (d + interval '1 month')::date;
    when 'yearly' then return (d + interval '1 year')::date;
    else return null;
  end case;
end;
$$;

-- Complete an activity. For a repeating one, move it to its next occurrence after today
-- (in the activity's timezone), shift its reminder by the same number of days and count
-- the completion. Runs as the caller: RLS decides whether they may do this.
create function public.complete_activity(p_id uuid)
returns public.activities
language plpgsql security invoker set search_path = ''
as $$
declare
  a public.activities;
  today date;
  nxt date;
  guard integer := 0;
begin
  select * into a from public.activities where id = p_id;
  if not found then
    raise exception 'activity not found' using errcode = 'P0002';
  end if;

  if a.repeat = 'none' or a.activity_date is null then
    update public.activities set status = 'done' where id = p_id returning * into a;
  else
    today := (now() at time zone a.time_zone)::date;
    nxt := public.next_occurrence(a.activity_date, a.repeat);
    while nxt <= today and guard < 5000 loop
      nxt := public.next_occurrence(nxt, a.repeat);
      guard := guard + 1;
    end loop;
    if a.repeat_until is not null and nxt > a.repeat_until then
      update public.activities
         set status = 'done', completed_count = completed_count + 1, last_completed_at = now()
       where id = p_id returning * into a;
    else
      update public.activities
         set activity_date = nxt,
             remind_at = case when remind_at is null then null else remind_at + (nxt - a.activity_date) * interval '1 day' end,
             completed_count = completed_count + 1,
             last_completed_at = now(),
             status = 'todo'
       where id = p_id returning * into a;
    end if;
  end if;

  if a.id is null then
    raise exception 'not allowed' using errcode = '42501';   -- readable but not writable (e.g. viewer, archived)
  end if;
  return a;
end;
$$;

-- --------------------------------------------------------------- reminders --
-- Mark due reminders as delivered, exactly once. Concurrent callers (two open tabs) cannot
-- both claim the same reminder: the row lock + re-checked WHERE lets only one update win.
-- Returns only the newly claimed ids (those should trigger a notification).
create function public.claim_due_reminders()
returns setof uuid
language plpgsql security invoker set search_path = ''
as $$
begin
  return query
    update public.activities
       set reminder_state = 'delivered'          -- the trigger records reminder_delivered_at
     where reminder_state = 'scheduled'
       and remind_at <= now()
       and status in ('todo', 'in_progress')
    returning id;
end;
$$;

revoke all on function public.next_occurrence(date, public.repeat_rule) from public, anon;
revoke all on function public.complete_activity(uuid) from public, anon;
revoke all on function public.claim_due_reminders() from public, anon;
grant execute on function public.next_occurrence(date, public.repeat_rule) to authenticated;
grant execute on function public.complete_activity(uuid) to authenticated;
grant execute on function public.claim_due_reminders() to authenticated;

-- ---------------------------------------------------- privileges + RLS --
revoke all on table public.activities from public, anon, authenticated;
grant select, delete on table public.activities to authenticated;
grant insert (workspace_id, list_id, type, title, notes, activity_date, start_time, end_time, time_zone,
              remind_at, priority, status, repeat, repeat_until)
  on table public.activities to authenticated;
grant update (workspace_id, list_id, type, title, notes, activity_date, start_time, end_time, time_zone,
              remind_at, priority, status, repeat, repeat_until,
              reminder_state, completed_count, last_completed_at)
  on table public.activities to authenticated;

alter table public.activities enable row level security;

create policy activities_select on public.activities for select to authenticated
  using (
    (workspace_id is null and owner_id = (select auth.uid()))
    or (workspace_id is not null and app.is_member(workspace_id))
  );
create policy activities_insert on public.activities for insert to authenticated
  with check (
    (workspace_id is null and owner_id = (select auth.uid()))
    or (workspace_id is not null and app.can_write(workspace_id))
  );
create policy activities_update on public.activities for update to authenticated
  using (
    (workspace_id is null and owner_id = (select auth.uid()))
    or (workspace_id is not null and app.can_write(workspace_id))
  )
  with check (
    (workspace_id is null and owner_id = (select auth.uid()))
    or (workspace_id is not null and app.can_write(workspace_id))
  );
create policy activities_delete on public.activities for delete to authenticated
  using (
    (workspace_id is null and owner_id = (select auth.uid()))
    or (workspace_id is not null and app.can_write(workspace_id))
  );

comment on table public.activities is
  'Unified activities (task, reminder, event, deadline, goal). Personal (no workspace) = owner only; workspace = members (RLS).';
