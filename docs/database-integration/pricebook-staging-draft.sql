-- REVIEW DRAFT ONLY. Not a migration. Do not execute on production.
-- Reuses foundation workspace membership authorization.
begin;
create table public.hava_master_services (
 id text primary key,
 name text not null check(length(trim(name))>0),
 category text not null,
 active boolean not null default true
);
create table public.hava_workspace_services (
 workspace_id uuid not null references public.workspaces(id),
 id text not null,
 master_id text references public.hava_master_services(id),
 name text not null check(length(trim(name))>0),
 category text not null,
 aliases text[] not null default '{}',
 active boolean not null default true,
 primary key(workspace_id,id)
);
create table public.hava_workspace_service_rates (
 workspace_id uuid not null,
 service_id text not null,
 unit text not null check(unit in ('m2','m3','tonne','lm','each','hour','day','bag','load','km','fixed')),
 cost_cents bigint check(cost_cents between 0 and 1000000000000),
 sell_cents bigint check(sell_cents between 0 and 1000000000000),
 includes_labour boolean not null default false,
 includes_materials boolean not null default false,
 active boolean not null default true,
 primary key(workspace_id,service_id,unit),
 foreign key(workspace_id,service_id) references public.hava_workspace_services(workspace_id,id)
);
alter table public.hava_master_services enable row level security;
alter table public.hava_workspace_services enable row level security;
alter table public.hava_workspace_service_rates enable row level security;
revoke all on public.hava_master_services,public.hava_workspace_services,public.hava_workspace_service_rates from public,anon,authenticated;
grant select on public.hava_master_services,public.hava_workspace_services to authenticated;
grant select,insert,update on public.hava_workspace_service_rates to authenticated;
create policy hava_master_read on public.hava_master_services for select to authenticated using(active);
create policy hava_services_read on public.hava_workspace_services for select to authenticated using(private.is_member(workspace_id));
create policy hava_rates_read on public.hava_workspace_service_rates for select to authenticated using(private.is_member(workspace_id));
create policy hava_rates_insert on public.hava_workspace_service_rates for insert to authenticated with check(private.can_edit(workspace_id));
create policy hava_rates_update on public.hava_workspace_service_rates for update to authenticated using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
-- Master and custom service writes intentionally unavailable to ordinary clients.
-- Before promotion: implement audited platform admin assignment, allowed unit enforcement,
-- immutable rate snapshots, seed catalogue, and two-workspace role tests.
-- Prevent workspace reassignment by restricting update grants.
revoke update on public.hava_workspace_service_rates from authenticated;
grant update(cost_cents,sell_cents,includes_labour,includes_materials,active) on public.hava_workspace_service_rates to authenticated;
commit;
