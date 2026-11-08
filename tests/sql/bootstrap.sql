\set ON_ERROR_STOP on
-- Disposable PostgreSQL 17 CI database. Mimics only Supabase auth identity and roles.
-- This file MUST NOT be applied to a real Supabase project.
create role authenticated nologin;
create role anon nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid stable language sql as $fn$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$fn$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
grant usage on schema public to authenticated, anon;
alter default privileges in schema public grant select,insert,update,delete on tables to authenticated;
create schema test;
create function test.ok(condition boolean, description text) returns void
language plpgsql as $fn$
begin
  if condition is distinct from true then
    raise exception 'FA-QUOTES ASSERTION FAILED: %', description;
  end if;
  raise notice 'PASS: %', description;
end $fn$;
create function test.must_reject(statement text, description text) returns void
language plpgsql as $fn$
begin
  begin
    execute statement;
  exception when others then
    raise notice 'PASS (rejected): % [%]', description, sqlstate;
    return;
  end;
  raise exception 'FA-QUOTES ASSERTION FAILED, expected rejection: %', description;
end $fn$;
grant usage on schema test to authenticated, anon;
grant execute on all functions in schema test to authenticated, anon;
insert into auth.users(id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
