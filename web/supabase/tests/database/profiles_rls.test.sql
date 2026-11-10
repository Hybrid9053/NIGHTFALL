-- =============================================================================
-- NIGHTFALL M1 — profiles security tests (pgTAP)       run: npm run test:db
-- Two real auth users (A, B) are inserted inside a transaction that is rolled back.
-- Each "as user" block switches to the `authenticated` role with that user's JWT claims,
-- exactly as PostgREST does for API requests.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(31);

-- ---------------------------------------------------------------- fixtures --
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'user.a@test.local', '', now(), now()),
  ('bbbbbbbb-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'user.b@test.local', '', now(), now());

-- ------------------------------------------------- structure & trigger --
select has_table('public', 'profiles', 'profiles table exists');
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS is enabled on profiles');
select is((select count(*)::int from public.profiles where id in ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002')), 2,
  'auth trigger created exactly one profile per new user');
select is((select timezone from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'Africa/Dar_es_Salaam', 'default timezone is Africa/Dar_es_Salaam');
select is((select locale from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'en', 'default locale is English');
select is((select email from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'), 'user.b@test.local', 'email copied from auth.users');

-- ------------------------------------------------------------- as user A --
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 1, 'A sees exactly one profile');
select is((select id::text from public.profiles), 'aaaaaaaa-0000-4000-8000-000000000001', 'A can read their own profile');
select is((select count(*)::int from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'), 0, 'A cannot read B''s profile');

select lives_ok($$ update public.profiles set full_name = 'Alice A', locale = 'sw', timezone = 'Europe/London' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'A can update their own allowed fields');
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'Alice A', 'A''s own update persisted');

-- A attempts to modify B: RLS filters the row out, so 0 rows change.
update public.profiles set full_name = 'hacked' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is((select count(*)::int from public.profiles where full_name = 'hacked'), 0, 'A''s update of B''s profile affects no visible row');

-- Privilege / integrity escalation attempts (column privileges)
select throws_ok($$ update public.profiles set id = 'bbbbbbbb-0000-4000-8000-000000000002' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null, 'A cannot change their profile id');
select throws_ok($$ update public.profiles set email = 'evil@test.local' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null, 'A cannot change their email directly');
select throws_ok($$ update public.profiles set created_at = now() - interval '1 year' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null, 'A cannot change created_at');
select throws_ok($$ insert into public.profiles (id, email) values ('cccccccc-0000-4000-8000-000000000003', 'x@test.local') $$,
  '42501', null, 'A cannot insert profiles');
select throws_ok($$ delete from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null, 'A cannot delete profiles');
select throws_ok($$ select public.handle_new_auth_user() $$, '42501', null, 'A cannot call the security-definer trigger function');
select throws_ok($$ select count(*) from auth.users $$, '42501', null, 'A cannot read auth.users');

-- Validation
select throws_ok($$ update public.profiles set timezone = 'Mars/Olympus' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '22023', null, 'invalid timezone rejected');
select throws_ok($$ update public.profiles set locale = 'fr' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', null, 'unsupported locale rejected');
select throws_ok($$ update public.profiles set full_name = repeat('x', 101) where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', null, 'over-long full name rejected');
select throws_ok($$ update public.profiles set avatar_url = 'javascript:alert(1)' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', null, 'non-https avatar URL rejected');

-- ------------------------------------------------------------- as user B --
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select id::text from public.profiles), 'bbbbbbbb-0000-4000-8000-000000000002', 'B can read their own profile');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, 'B cannot read A''s profile');
select is((select full_name from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'), null, 'B''s profile was not modified by A');

-- ----------------------------------------------- forged / missing identity --
select set_config('request.jwt.claims', '{"sub":"99999999-0000-4000-8000-000000000009","role":"authenticated"}', true);
select is((select count(*)::int from public.profiles), 0, 'a JWT for a non-existent user sees no profiles');
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.profiles), 0, 'authenticated role without claims sees no profiles');

-- ------------------------------------------------------------------ anon --
reset role;
set local role anon;
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ update public.profiles set full_name = 'x' $$, '42501', null, 'anon cannot update profiles');

-- --------------------------------------------- cascade on account delete --
reset role;
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is((select count(*)::int from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'), 0, 'deleting the auth user deletes the profile');

select * from finish();
rollback;
