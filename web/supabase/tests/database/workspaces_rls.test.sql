-- =============================================================================
-- NIGHTFALL M2 — workspace isolation tests (pgTAP)          run: npm run test:db
-- Users A and B, plus V (viewer in A's workspace, inserted as service to test roles).
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(51);

-- ---------------------------------------------------------------- guards --
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
  'every table in the public schema has RLS enabled');

-- ---------------------------------------------------------------- fixtures --
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ws.a@test.local', '', now(), now()),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ws.b@test.local', '', now(), now()),
  ('cccccccc-0000-4000-8000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ws.v@test.local', '', now(), now());

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- ------------------------------------------------------- A creates workspaces --
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-00000000000a');

select lives_ok($$ insert into ids values ('a1', public.create_workspace('Shop', 'my duka', 'business', 'store', 'sand', array['Daily tasks','Stock'])) $$,
  'A creates a workspace with lists atomically');
select lives_ok($$ insert into ids values ('a2', public.create_workspace('Personal', null, 'personal', 'home', 'silver', array['Home'])) $$,
  'A creates a second workspace');
select is((select count(*)::int from public.workspace_lists where workspace_id = (select v from ids where k='a1')), 2, 'lists were created with the workspace');
select is((select role::text from public.workspace_members where workspace_id = (select v from ids where k='a1') and user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'owner',
  'creator automatically becomes owner');
select lives_ok($$ insert into public.activities (workspace_id, list_id, title, activity_date) values ((select v from ids where k='a1'), (select id from public.workspace_lists where workspace_id=(select v from ids where k='a1') and name='Stock'), 'Order sugar', current_date + 1) $$,
  'A adds a task to a list in A''s workspace');
select is((select owner_id::text from public.activities where title = 'Order sugar'), 'aaaaaaaa-0000-4000-8000-00000000000a', 'owner_id comes from the session');
select throws_ok($$ insert into public.activities (workspace_id, title, owner_id) values ((select v from ids where k='a1'), 'forged', 'bbbbbbbb-0000-4000-8000-00000000000b') $$,
  '42501', null, 'A cannot forge owner_id');
select throws_ok($$ insert into public.workspaces (owner_id, name) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'For B') $$,
  '42501', null, 'A cannot create a workspace owned by B');

-- cross-workspace link inside A's own workspaces is impossible
select throws_ok($$ insert into public.activities (workspace_id, list_id, title) values ((select v from ids where k='a2'), (select id from public.workspace_lists where workspace_id=(select v from ids where k='a1') limit 1), 'wrong list') $$,
  '23503', null, 'a task cannot point to a list in another workspace (composite FK)');

-- completion bookkeeping
update public.activities set status = 'done' where title = 'Order sugar';
select isnt((select completed_at from public.activities where title = 'Order sugar'), null, 'completing a task sets completed_at');
update public.activities set status = 'todo' where title = 'Order sugar';
select is((select completed_at from public.activities where title = 'Order sugar'), null, 're-opening a task clears completed_at');

-- -------------------------------------------------------- B creates + attacks --
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-00000000000b');
select lives_ok($$ insert into ids values ('b1', public.create_workspace('Teaching', null, 'teaching', 'book', 'sage', array['Marking'])) $$, 'B creates a workspace');
insert into public.activities (workspace_id, title) values ((select v from ids where k='b1'), 'Mark Form 2 essays');

select is((select count(*)::int from public.workspaces), 1, 'B sees only B''s workspace');
select is((select count(*)::int from public.workspaces where id = (select v from ids where k='a1')), 0, 'B cannot read A''s workspace');
select is((select count(*)::int from public.workspace_lists where workspace_id = (select v from ids where k='a1')), 0, 'B cannot read A''s lists');
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='a1')), 0, 'B cannot read A''s tasks');
select is((select count(*)::int from public.workspace_members where workspace_id = (select v from ids where k='a1')), 0, 'B cannot see A''s memberships');
select is((select count(*)::int from public.audit_events where actor_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B cannot read A''s audit trail');

select throws_ok($$ insert into public.activities (workspace_id, title) values ((select v from ids where k='a1'), 'injected') $$,
  '42501', null, 'B cannot add a task to A''s workspace');
select throws_ok($$ insert into public.workspace_lists (workspace_id, name) values ((select v from ids where k='a1'), 'injected') $$,
  '42501', null, 'B cannot add a list to A''s workspace');
select throws_ok($$ insert into public.workspace_members (workspace_id, user_id, role) values ((select v from ids where k='a1'), 'bbbbbbbb-0000-4000-8000-00000000000b', 'owner') $$,
  '42501', null, 'B cannot add themselves to A''s workspace');
update public.workspaces set name = 'pwned' where id = (select v from ids where k='a1');
update public.activities set title = 'pwned' where workspace_id = (select v from ids where k='a1');
delete from public.activities where workspace_id = (select v from ids where k='a1');
delete from public.workspace_lists where workspace_id = (select v from ids where k='a1');
select throws_ok($$ update public.activities set workspace_id = (select v from ids where k='a1') where workspace_id = (select v from ids where k='b1') $$,
  '42501', null, 'B cannot move a task into A''s workspace');
select throws_ok($$ select public.create_workspace('x', null, 'blank', 'square', 'silver', array(select 'l' || g from generate_series(1, 13) g)) $$,
  '22023', null, 'workspace creation rejects more than 12 lists');
select throws_ok($$ insert into public.activities (workspace_id, title) values ((select v from ids where k='b1'), '   ') $$,
  '23514', null, 'blank task title rejected');
select throws_ok($$ select public.create_workspace('x', null, 'hospital', 'square', 'silver', null) $$,
  '23514', null, 'unknown starter rejected (no healthcare starter in M2)');
select throws_ok($$ select public.create_workspace('x', null, 'blank', 'square', 'neon-green', null) $$,
  '23514', null, 'unknown colour rejected');

-- ---------------------------------------- A verifies nothing changed ---
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-00000000000a');
select is((select name from public.workspaces where id = (select v from ids where k='a1')), 'Shop', 'A''s workspace name unchanged by B');
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='a1') and title = 'Order sugar'), 1, 'A''s task untouched by B');
select is((select count(*)::int from public.workspace_lists where workspace_id = (select v from ids where k='a1')), 2, 'A''s lists untouched by B');
select is((select count(*)::int from public.activities where title = 'Mark Form 2 essays'), 0, 'A cannot read B''s tasks');

-- immutable / protected columns
select throws_ok($$ update public.workspaces set owner_id = 'bbbbbbbb-0000-4000-8000-00000000000b' where id = (select v from ids where k='a1') $$,
  '42501', null, 'owner_id cannot be changed');
select throws_ok($$ update public.workspaces set starter = 'blank' where id = (select v from ids where k='a1') $$,
  '42501', null, 'starter cannot be changed');
select throws_ok($$ update public.activities set owner_id = null where workspace_id = (select v from ids where k='a1') $$,
  '42501', null, 'owner_id cannot be changed');
select throws_ok($$ update public.workspace_lists set workspace_id = (select v from ids where k='a2') where workspace_id = (select v from ids where k='a1') $$,
  '42501', null, 'a list cannot be moved to another workspace');
select throws_ok($$ insert into public.audit_events (action, target_type) values ('fake', 'x') $$,
  '42501', null, 'users cannot write audit events');
select throws_ok($$ delete from public.audit_events $$, '42501', null, 'users cannot delete audit events');

-- --------------------------------------------- viewer role (inserted as service) --
reset role;
insert into public.workspace_members (workspace_id, user_id, role) values ((select v from ids where k='a1'), 'cccccccc-0000-4000-8000-00000000000c', 'viewer');
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-4000-8000-00000000000c');
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='a1')), 1, 'a viewer can read the workspace''s tasks');
select throws_ok($$ insert into public.activities (workspace_id, title) values ((select v from ids where k='a1'), 'viewer write') $$,
  '42501', null, 'a viewer cannot add tasks');
update public.activities set title = 'viewer edit' where workspace_id = (select v from ids where k='a1');
select is((select count(*)::int from public.activities where title = 'viewer edit'), 0, 'a viewer cannot edit tasks');
update public.workspaces set name = 'viewer rename' where id = (select v from ids where k='a1');
select is((select name from public.workspaces where id = (select v from ids where k='a1')), 'Shop', 'a viewer cannot rename the workspace');

-- ------------------------------------------------ archive: read-only --
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-00000000000a');
update public.workspaces set status = 'archived' where id = (select v from ids where k='a2');
select isnt((select archived_at from public.workspaces where id = (select v from ids where k='a2')), null, 'archiving sets archived_at');
select throws_ok($$ insert into public.activities (workspace_id, title) values ((select v from ids where k='a2'), 'into archive') $$,
  '42501', null, 'archived workspaces are read-only');
update public.workspaces set status = 'active' where id = (select v from ids where k='a2');
select lives_ok($$ insert into public.activities (workspace_id, title) values ((select v from ids where k='a2'), 'after unarchive') $$, 'unarchived workspace is writable again');

-- ------------------------------------------ recently deleted (bin) & restore --
delete from public.workspaces where id = (select v from ids where k='a1');
select is((select count(*)::int from public.workspaces where id = (select v from ids where k='a1')), 1, 'permanent delete is ignored unless the workspace is in the bin');
update public.workspaces set deleted_at = now() where id = (select v from ids where k='a1');
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='a1')), 0, 'tasks of a binned workspace are hidden');
select is((select count(*)::int from public.workspaces where id = (select v from ids where k='a1')), 1, 'the owner still sees the binned workspace (to restore it)');
select pg_temp.as_user('cccccccc-0000-4000-8000-00000000000c');
select is((select count(*)::int from public.workspaces where id = (select v from ids where k='a1')), 0, 'other members do not see a binned workspace');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-00000000000a');
update public.workspaces set deleted_at = null where id = (select v from ids where k='a1');
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='a1')), 1, 'restoring brings the tasks back');
update public.workspaces set deleted_at = now() where id = (select v from ids where k='a1');
delete from public.workspaces where id = (select v from ids where k='a1');
reset role;
select is((select count(*)::int from public.activities where workspace_id = (select v from ids where k='a1')), 0, 'permanent delete removes the tasks');
select is(
  (select array_agg(action order by id) from public.audit_events where workspace_id = (select v from ids where k='a1')),
  array['workspace.create', 'workspace.move_to_bin', 'workspace.restore', 'workspace.move_to_bin', 'workspace.delete_permanently'],
  'the workspace lifecycle is recorded in the audit trail');

select * from finish();
rollback;
