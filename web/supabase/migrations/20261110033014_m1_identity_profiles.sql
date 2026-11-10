-- =============================================================================
-- NIGHTFALL M1 — Identity: user profiles
-- docs/DATABASE_SCHEMA.md §3 (profiles) · docs/SECURITY_REQUIREMENTS.md §2–§3
--
-- Security model
--   * One profile per auth user (id = auth.users.id). Rows are created ONLY by the
--     auth trigger below — clients have no INSERT or DELETE privilege.
--   * RLS: a user can SELECT / UPDATE only the row whose id = auth.uid().
--   * Column privileges: clients may update only full_name, avatar_url, locale,
--     timezone and onboarded_at. id, email, created_at and updated_at are not
--     client-writable (email is synced from auth.users by trigger).
--   * anon has no access at all.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Table
-- -----------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  full_name     text
                check (full_name is null or char_length(btrim(full_name)) between 1 and 100),
  -- Optional profile image. Upload arrives with Storage (M5); until then only an
  -- https URL may be stored, and the UI renders initials.
  avatar_url    text
                check (avatar_url is null or (char_length(avatar_url) <= 2048 and avatar_url ~ '^https://')),
  locale        text not null default 'en'
                check (locale in ('en', 'sw')),
  timezone      text not null default 'Africa/Dar_es_Salaam'
                check (char_length(timezone) between 1 and 64),
  -- Set when the invited user has chosen a password and completed registration.
  onboarded_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is 'One row per NIGHTFALL user. Owner-only access via RLS.';

-- -----------------------------------------------------------------------------
-- Integrity trigger: valid IANA timezone, immutable keys, updated_at
-- -----------------------------------------------------------------------------
create function public.profiles_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone: %', new.timezone using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'profiles.id is immutable' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'profiles.created_at is immutable' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;

  return new;
end;
$$;

create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

-- -----------------------------------------------------------------------------
-- Auth triggers: create the profile for every new auth user; keep email in sync
-- SECURITY DEFINER with an empty search_path (all names schema-qualified).
-- -----------------------------------------------------------------------------
create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create function public.handle_auth_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_auth_user_email_change();

-- Trigger functions must not be callable directly by API roles.
revoke all on function public.profiles_before_write()          from public, anon, authenticated;
revoke all on function public.handle_new_auth_user()           from public, anon, authenticated;
revoke all on function public.handle_auth_user_email_change()  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Privileges (least privilege) + Row Level Security
-- -----------------------------------------------------------------------------
revoke all on table public.profiles from public, anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (full_name, avatar_url, locale, timezone, onboarded_at)
  on table public.profiles to authenticated;

alter table public.profiles enable row level security;

-- (select auth.uid()) is evaluated once per statement (Supabase RLS performance guidance).
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No INSERT / DELETE policies: profiles are created by trigger and removed by
-- ON DELETE CASCADE when the auth user is deleted.
