-- =============================================================================
-- NIGHTFALL M3 — unified activities: security + integrity tests (pgTAP)
-- Users A, B (independent) and V (viewer in A's workspace). Personal and workspace
-- activities are tested separately.                            run: npm run test:db
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(47);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('a1111111-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'act.a@test.local', '', now(), now()),
  ('b2222222-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'act.b@test.local', '', now(), now()),
  ('c3333333-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'act.v@test.local', '', now(), now());

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- =================================================== A: personal activities --
select pg_temp.as_user('a1111111-0000-4000-8000-000000000001');
select lives_ok($$ with x as (insert into public.activities (type, title, activity_date, start_time, remind_at)
                   values ('reminder', 'Call mum', current_date, '18:00', now() - interval '5 minutes') returning id) insert into ids select 'pa', id from x $$,
  'A creates a personal reminder without any workspace');
select is((select owner_id::text from public.activities where id = (select v from ids where k='pa')), 'a1111111-0000-4000-8000-000000000001', 'owner comes from the session');
select is((select reminder_state::text from public.activities where id = (select v from ids where k='pa')), 'scheduled', 'a reminder time makes the reminder scheduled');
select lives_ok($$ with x as (insert into public.activities (type, title, activity_date, priority, status)
                   values ('goal', 'Read 12 books', current_date + 300, 'urgent', 'in_progress') returning id) insert into ids select 'pb', id from x $$,
  'new values work: goal type, urgent priority, in-progress status');
select throws_ok($$ insert into public.activities (title, owner_id) values ('for B', 'b2222222-0000-4000-8000-000000000002') $$,
  '42501', null, 'A cannot create an activity owned by someone else');

-- workspace for A
select lives_ok($$ insert into ids values ('wa', public.create_workspace('School', null, 'school', 'pencil', 'sky', array['Homework'])) $$, 'A creates a workspace');
select lives_ok($$ with x as (insert into public.activities (workspace_id, type, title, activity_date)
                   values ((select v from ids where k='wa'), 'deadline', 'Maths homework', current_date + 1) returning id) insert into ids select 'wt', id from x $$,
  'A adds a deadline to the workspace');

-- integrity
select throws_ok($$ insert into public.activities (title, list_id) values ('bad', (select id from public.workspace_lists where workspace_id = (select v from ids where k='wa') limit 1)) $$,
  '23514', null, 'a personal activity cannot point to a workspace list');
select throws_ok($$ insert into public.activities (title, activity_date, start_time, end_time) values ('bad', current_date, '10:00', '09:00') $$,
  '23514', null, 'an event cannot end before it starts');
select throws_ok($$ insert into public.activities (title, repeat) values ('bad', 'daily') $$,
  '23514', null, 'a repeating activity needs a date');
select throws_ok($$ insert into public.activities (title, time_zone) values ('bad', 'Mars/Olympus') $$,
  '22023', null, 'invalid timezone rejected');
select throws_ok($$ insert into public.activities (title, start_time) values ('bad', '09:00') $$,
  '23514', null, 'a time needs a date');
select throws_ok($$ insert into public.activities (type, title) values ('meeting', 'bad') $$,
  '22P02', null, 'unknown activity type rejected');

-- ========================================================= B: attacks on A --
select pg_temp.as_user('b2222222-0000-4000-8000-000000000002');
insert into public.activities (title) values ('B''s own task');
select is((select count(*)::int from public.activities), 1, 'B sees only B''s own activity');
select is((select count(*)::int from public.activities where id = (select v from ids where k='pa')), 0, 'B cannot read A''s personal activity');
select is((select count(*)::int from public.activities where id = (select v from ids where k='wt')), 0, 'B cannot read A''s workspace activity');
update public.activities set title = 'pwned' where id in ((select v from ids where k='pa'), (select v from ids where k='wt'));
delete from public.activities where id in ((select v from ids where k='pa'), (select v from ids where k='wt'));
select throws_ok($$ insert into public.activities (workspace_id, title) values ((select v from ids where k='wa'), 'injected') $$,
  '42501', null, 'B cannot add an activity to A''s workspace');
select throws_ok($$ update public.activities set workspace_id = (select v from ids where k='wa') where title = 'B''s own task' $$,
  '42501', null, 'B cannot move an activity into A''s workspace');
select throws_ok($$ select public.complete_activity((select v from ids where k='pa')) $$,
  'P0002', null, 'B cannot complete A''s personal activity (it does not exist for B)');
select is((select count(*)::int from public.claim_due_reminders()), 0, 'B''s reminder claim never touches A''s reminders');

-- ====================================================== A: nothing changed --
select pg_temp.as_user('a1111111-0000-4000-8000-000000000001');
select is((select title from public.activities where id = (select v from ids where k='pa')), 'Call mum', 'A''s personal activity untouched by B');
select is((select title from public.activities where id = (select v from ids where k='wt')), 'Maths homework', 'A''s workspace activity untouched by B');
select is((select reminder_state::text from public.activities where id = (select v from ids where k='pa')), 'scheduled', 'A''s reminder still scheduled');
select throws_ok($$ update public.activities set owner_id = 'b2222222-0000-4000-8000-000000000002' where id = (select v from ids where k='pa') $$,
  '42501', null, 'owner_id cannot be changed');
select is((select count(*)::int from public.activities where title = 'B''s own task'), 0, 'A cannot read B''s activity');

-- moving a workspace activity to personal keeps the owner; moving into a workspace needs write access
select lives_ok($$ update public.activities set workspace_id = null, list_id = null where id = (select v from ids where k='wt') $$, 'A can move an activity out of a workspace (becomes personal)');
select lives_ok($$ update public.activities set workspace_id = (select v from ids where k='wa') where id = (select v from ids where k='wt') $$, 'and back into A''s workspace');

-- ============================================== reminders: exactly once --
select is((select count(*)::int from public.claim_due_reminders()), 1, 'A''s due reminder is claimed once');
select is((select count(*)::int from public.claim_due_reminders()), 0, 'a second claim returns nothing (no duplicate delivery)');
select is((select reminder_state::text from public.activities where id = (select v from ids where k='pa')), 'delivered', 'reminder is marked delivered');
select isnt((select reminder_delivered_at from public.activities where id = (select v from ids where k='pa')), null, 'delivery time recorded');
update public.activities set remind_at = now() + interval '1 hour' where id = (select v from ids where k='pa');
select is((select reminder_state::text from public.activities where id = (select v from ids where k='pa')), 'scheduled', 'changing the reminder time schedules it again');
select is((select count(*)::int from public.claim_due_reminders()), 0, 'a future reminder is not claimed');
insert into public.activities (title, remind_at, status) values ('done already', now() - interval '1 minute', 'done');
select is((select count(*)::int from public.claim_due_reminders()), 0, 'reminders of completed activities are not delivered');
update public.activities set remind_at = null where id = (select v from ids where k='pa');
select is((select reminder_state::text from public.activities where id = (select v from ids where k='pa')), 'none', 'removing the reminder time clears the reminder');

-- =============================================================== recurrence --
select is(public.next_occurrence('2026-11-13', 'weekdays'), '2026-11-16'::date, 'weekdays: Friday → Monday');
select is(public.next_occurrence('2026-01-31', 'monthly'), '2026-02-28'::date, 'monthly on the 31st clamps to month end');
select is(public.next_occurrence('2026-11-10', 'weekly'), '2026-11-17'::date, 'weekly: +7 days');
with x as (insert into public.activities (title, activity_date, repeat, remind_at)
  values ('Water plants', current_date - 3, 'daily', (current_date - 3) + time '07:00') returning id) insert into ids select 'rd', id from x;
select lives_ok($$ select public.complete_activity((select v from ids where k='rd')) $$, 'complete a daily repeating activity');
select ok((select activity_date > (now() at time zone time_zone)::date from public.activities where id = (select v from ids where k='rd')),
  'an overdue repeating activity moves to its next date after today');
select is((select status::text || '/' || completed_count from public.activities where id = (select v from ids where k='rd')), 'todo/1',
  'it stays to-do and counts the completion');
select is((select (remind_at at time zone 'UTC')::date - activity_date from public.activities where id = (select v from ids where k='rd')), 0,
  'its reminder moved with it');
with x as (insert into public.activities (title, activity_date, repeat, repeat_until)
  values ('Last lesson', current_date, 'weekly', current_date + 3) returning id) insert into ids select 'ru', id from x;
select is((select status::text from public.complete_activity((select v from ids where k='ru'))), 'done', 'a series past its end date is completed');

-- ======================================================= viewer in A's workspace --
reset role;
insert into public.workspace_members (workspace_id, user_id, role) values ((select v from ids where k='wa'), 'c3333333-0000-4000-8000-000000000003', 'viewer');
set local role authenticated;
select pg_temp.as_user('c3333333-0000-4000-8000-000000000003');
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='wa')), 1, 'a viewer can read workspace activities');
select is((select count(*)::int from public.activities where workspace_id is null), 0, 'a viewer never sees the owner''s personal activities');
select throws_ok($$ select public.complete_activity((select v from ids where k='wt')) $$, '42501', null, 'a viewer cannot complete workspace activities');

-- ================================================ account deletion (M2 regression) --
reset role;
delete from auth.users where id = 'a1111111-0000-4000-8000-000000000001';
select is((select count(*)::int from public.activities where owner_id = 'a1111111-0000-4000-8000-000000000001'), 0,
  'deleting an account deletes its activities (and no longer fails)');

select * from finish();
rollback;
