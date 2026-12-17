-- FA-Quotes staging migration 001. Apply ONLY to a dedicated new Supabase project.
-- Never run against the legacy MakQuote/trade-quote-bot database.
create extension if not exists pgcrypto;
create schema if not exists private;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 150),
  abn text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.workspace_memberships (
  workspace_id uuid not null references public.workspaces(id),
  user_id uuid not null references auth.users(id),
  role text not null check (role in ('owner','admin','estimator','viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);

-- SECURITY DEFINER helpers are in a non-exposed schema with a fixed search_path.
-- They exist solely to prevent recursive membership RLS checks.
create function private.is_member(p_workspace uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.workspace_memberships m
    where m.workspace_id = p_workspace and m.user_id = auth.uid())
$$;
create function private.can_edit(p_workspace uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.workspace_memberships m
    where m.workspace_id = p_workspace and m.user_id = auth.uid()
      and m.role in ('owner','admin','estimator'))
$$;
revoke all on function private.is_member(uuid), private.can_edit(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid), private.can_edit(uuid) to authenticated;

create function private.bootstrap_owner()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.workspace_memberships(workspace_id,user_id,role)
  values (new.id,new.created_by,'owner');
  return new;
end;
$$;
create trigger workspaces_bootstrap_owner after insert on public.workspaces
for each row execute function private.bootstrap_owner();

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  name text not null check(length(trim(name)) > 0),
  email text,
  phone text,
  address text,
  created_at timestamptz not null default now(),
  unique(workspace_id,id)
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  name text not null check(length(trim(name)) > 0),
  website text,
  created_at timestamptz not null default now(),
  unique(workspace_id,id)
);
create table public.catalogue_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  supplier_id uuid,
  sku text,
  name text not null,
  unit text not null,
  permission_status text not null default 'unreviewed'
    check(permission_status in ('unreviewed','approved','restricted')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,supplier_id) references public.suppliers(workspace_id,id),
  unique(workspace_id,id)
);
create table public.rate_book_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  catalogue_item_id uuid,
  label text not null,
  kind text not null check(kind in ('supply','installation','preparation','other')),
  unit text not null,
  unit_price_cents bigint not null check(unit_price_cents between 0 and 1000000000000),
  tax_basis text not null default 'inclusive' check(tax_basis in ('inclusive','exclusive')),
  internal_cost_cents bigint check(internal_cost_cents >= 0),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id,catalogue_item_id) references public.catalogue_items(workspace_id,id),
  unique(workspace_id,id)
);
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  customer_id uuid not null,
  quote_number text not null,
  project_title text not null,
  job_address text,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,customer_id) references public.customers(workspace_id,id),
  unique(workspace_id,id),
  unique(workspace_id,quote_number)
);
create table public.quote_revisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  quote_id uuid not null,
  version int not null check(version >= 1),
  status text not null default 'draft' check(status in ('draft','approved')),
  notes text,
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  approved_payload jsonb,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,quote_id) references public.quotes(workspace_id,id),
  unique(workspace_id,id),
  unique(workspace_id,quote_id,version),
  constraint approved_fields_consistent check (
    (status='draft' and approved_at is null and approved_by is null and approved_payload is null)
    or
    (status='approved' and approved_at is not null and approved_by is not null and approved_payload is not null)
  )
);
create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  revision_id uuid not null,
  sort_order int not null default 0,
  label text not null check(length(trim(label)) > 0),
  kind text not null check(kind in ('supply','installation','preparation','other')),
  quantity_milli bigint not null check(quantity_milli between 1 and 9000000000000),
  unit_price_cents bigint not null check(unit_price_cents between 0 and 1000000000000),
  tax_basis text not null check(tax_basis in ('inclusive','exclusive')),
  internal_cost_cents bigint check(internal_cost_cents >= 0),
  foreign key (workspace_id,revision_id) references public.quote_revisions(workspace_id,id)
);
create table public.followup_schedules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  quote_id uuid not null,
  due_at timestamptz not null,
  channel text not null check(channel in ('email','sms')),
  state text not null default 'pending' check(state in ('pending','cancelled')),
  created_at timestamptz not null default now(),
  foreign key (workspace_id,quote_id) references public.quotes(workspace_id,id)
);
-- Integration metadata only; access tokens must be kept in secret storage/server-side.
create table public.accounting_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  provider text not null check(provider in ('xero','myob','quickbooks')),
  status text not null default 'disconnected' check(status in ('disconnected','pending','connected','error')),
  external_tenant_ref text,
  connected_at timestamptz,
  unique(workspace_id,provider)
);

create index customers_workspace on public.customers(workspace_id);
create index suppliers_workspace on public.suppliers(workspace_id);
create index catalogue_workspace on public.catalogue_items(workspace_id);
create index ratebook_workspace on public.rate_book_items(workspace_id);
create index quotes_workspace on public.quotes(workspace_id);
create index revisions_workspace_quote on public.quote_revisions(workspace_id,quote_id);
create index lines_workspace_revision on public.quote_lines(workspace_id,revision_id);
create index followups_workspace_due on public.followup_schedules(workspace_id,due_at);

-- Approved revisions and their lines are immutable; a change requires a NEW draft.
create function private.reject_approved_revision_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.status = 'approved' then
    raise exception 'Approved quote revision is immutable';
  end if;
  return coalesce(new,old);
end;
$$;
create trigger immutable_approved_revision
before update or delete on public.quote_revisions
for each row execute function private.reject_approved_revision_change();

create function private.reject_approved_line_change()
returns trigger language plpgsql set search_path = ''
as $$
declare current_status text;
begin
  if tg_op = 'UPDATE' and
    (new.workspace_id <> old.workspace_id or new.revision_id <> old.revision_id) then
    raise exception 'Cannot reparent a quote line';
  end if;
  select r.status into current_status from public.quote_revisions r
  where r.id = (case when tg_op = 'DELETE' then old.revision_id else new.revision_id end)
    and r.workspace_id = (case when tg_op = 'DELETE' then old.workspace_id else new.workspace_id end)
  for update;
  if current_status is distinct from 'draft' then
    raise exception 'Only draft quote lines can be edited';
  end if;
  return coalesce(new,old);
end;
$$;
create trigger immutable_approved_lines
before insert or update or delete on public.quote_lines
for each row execute function private.reject_approved_line_change();

alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.customers enable row level security;
alter table public.suppliers enable row level security;
alter table public.catalogue_items enable row level security;
alter table public.rate_book_items enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_revisions enable row level security;
alter table public.quote_lines enable row level security;
alter table public.followup_schedules enable row level security;
alter table public.accounting_connections enable row level security;

create policy workspace_select on public.workspaces for select to authenticated
  using (private.is_member(id));
create policy workspace_insert on public.workspaces for insert to authenticated
  with check(created_by = auth.uid());
create policy workspace_update on public.workspaces for update to authenticated
  using (private.can_edit(id)) with check(private.can_edit(id));
create policy memberships_select on public.workspace_memberships for select to authenticated
  using (private.is_member(workspace_id));
-- Membership mutations are intentionally blocked pending audited invite/join RPCs.
create policy customers_select on public.customers for select to authenticated
  using(private.is_member(workspace_id));
create policy customers_write on public.customers for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy suppliers_select on public.suppliers for select to authenticated
  using(private.is_member(workspace_id));
create policy suppliers_write on public.suppliers for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy catalogue_select on public.catalogue_items for select to authenticated
  using(private.is_member(workspace_id));
create policy catalogue_write on public.catalogue_items for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy ratebook_select on public.rate_book_items for select to authenticated
  using(private.is_member(workspace_id));
create policy ratebook_write on public.rate_book_items for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy quotes_select on public.quotes for select to authenticated
  using(private.is_member(workspace_id));
create policy quotes_write on public.quotes for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy revisions_select on public.quote_revisions for select to authenticated
  using(private.is_member(workspace_id));
create policy revisions_insert on public.quote_revisions for insert to authenticated
  with check(private.can_edit(workspace_id) and status='draft'
    and approved_at is null and approved_by is null and approved_payload is null);
create policy revisions_update on public.quote_revisions for update to authenticated
  using(private.can_edit(workspace_id) and status='draft')
  with check(private.can_edit(workspace_id) and status='draft');
create policy lines_select on public.quote_lines for select to authenticated
  using(private.is_member(workspace_id));
create policy lines_write on public.quote_lines for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy followups_select on public.followup_schedules for select to authenticated
  using(private.is_member(workspace_id));
create policy followups_write on public.followup_schedules for all to authenticated
  using(private.can_edit(workspace_id)) with check(private.can_edit(workspace_id));
create policy accounting_select on public.accounting_connections for select to authenticated
  using(private.is_member(workspace_id));
-- No direct accounting connection writes until OAuth callbacks are implemented.

-- Lock down direct revision status changes: only the approved RPC may approve.
revoke all on public.quote_revisions from anon, authenticated;
grant select, insert on public.quote_revisions to authenticated;
grant update(notes) on public.quote_revisions to authenticated;
revoke all on public.workspace_memberships from anon, authenticated;
grant select on public.workspace_memberships to authenticated;
revoke all on public.accounting_connections from anon, authenticated;
grant select on public.accounting_connections to authenticated;

-- Atomic, auditable, contractor-only approval. Amounts derived in PostgreSQL
-- from integer cents / thousandths with numeric rounding, not from browser totals.
create function public.approve_quote_revision(p_revision_id uuid, p_expected_version integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v public.quote_revisions%rowtype;
  v_quote public.quotes%rowtype;
  v_workspace public.workspaces%rowtype;
  v_customer public.customers%rowtype;
  v_lines jsonb;
  v_net numeric;
  v_gst numeric;
  v_gross numeric;
  v_payload jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select * into v from public.quote_revisions where id=p_revision_id for update;
  if not found then raise exception 'Revision not found'; end if;
  if not private.can_edit(v.workspace_id) then raise exception 'Not authorised for this workspace'; end if;
  if v.status <> 'draft' or v.version <> p_expected_version then
    raise exception 'Stale or previously approved revision';
  end if;
  select * into v_quote from public.quotes
    where id=v.quote_id and workspace_id=v.workspace_id;
  select * into v_workspace from public.workspaces where id=v.workspace_id;
  select * into v_customer from public.customers
    where id=v_quote.customer_id and workspace_id=v.workspace_id;

  with priced as (
    select l.sort_order, l.id, l.label, l.kind, l.quantity_milli, l.unit_price_cents, l.tax_basis,
      round(l.quantity_milli::numeric*l.unit_price_cents::numeric/1000) as amount
    from public.quote_lines l
    where l.revision_id=v.id and l.workspace_id=v.workspace_id
  ), calculations as (
    select *,
      case when tax_basis='inclusive' then round(amount*10/11) else amount end as net,
      case when tax_basis='inclusive' then amount-round(amount*10/11)
           else round(amount/10) end as gst,
      case when tax_basis='inclusive' then amount else amount+round(amount/10) end as gross
    from priced
  )
  select coalesce(jsonb_agg(jsonb_build_object(
     'id',id,'label',label,'kind',kind,'quantityMilli',quantity_milli,
     'unitPriceCents',unit_price_cents,'taxBasis',tax_basis,
     'netCents',net,'gstCents',gst,'grossCents',gross)
     order by sort_order,id),'[]'::jsonb),
     coalesce(sum(net),0),coalesce(sum(gst),0),coalesce(sum(gross),0)
  into v_lines,v_net,v_gst,v_gross from calculations;

  if jsonb_array_length(v_lines) < 1 then raise exception 'Cannot approve an empty quote'; end if;
  if v_gross > 1000000000000 then raise exception 'Quote total exceeds maximum'; end if;
  v_payload := jsonb_build_object(
    'quoteId',v_quote.id,'quoteNumber',v_quote.quote_number,
    'version',v.version,'currency','AUD','gstRate','10%',
    'contractorName',v_workspace.name,'contractorAbn',v_workspace.abn,
    'customerName',v_customer.name,'projectTitle',v_quote.project_title,
    'siteAddress',v_quote.job_address,'approvedAt',now(),
    'lines',v_lines,'netCents',v_net,'gstCents',v_gst,'grossCents',v_gross
  );
  update public.quote_revisions set status='approved',approved_by=auth.uid(),
     approved_at=now(),approved_payload=v_payload where id=v.id;
  return v_payload;
end;
$$;
revoke all on function public.approve_quote_revision(uuid,integer) from public, anon;
grant execute on function public.approve_quote_revision(uuid,integer) to authenticated;

comment on table public.accounting_connections is 'Staging metadata only; never store OAuth access or refresh tokens in this table.';
comment on column public.quote_revisions.approved_payload is 'Frozen allow-listed customer export. Never include contractor cost or margin fields.';
