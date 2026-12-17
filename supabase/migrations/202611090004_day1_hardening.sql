-- Migration 004: Day 1 staging guardrails. No production database is modified.
alter table public.workspaces
  add column contact_email text,
  add column contact_phone text,
  add column contact_address text;
alter table public.quote_revisions
  add column edit_counter int not null default 0 check(edit_counter >= 0);

create function private.can_manage_workspace(p_workspace uuid)
returns boolean language sql stable security definer set search_path = ''
as $fn$
  select exists(select 1 from public.workspace_memberships m
    where m.workspace_id=p_workspace and m.user_id=auth.uid()
      and m.role in ('owner','admin'))
$fn$;
revoke all on function private.can_manage_workspace(uuid) from public,anon;
grant execute on function private.can_manage_workspace(uuid) to authenticated;
drop policy workspace_update on public.workspaces;
create policy workspace_update on public.workspaces for update to authenticated
  using (private.can_manage_workspace(id))
  with check (private.can_manage_workspace(id));

create function private.guard_workspace_identity()
returns trigger language plpgsql set search_path = ''
as $fn$
begin
  if new.id is distinct from old.id or new.created_by is distinct from old.created_by then
    raise exception 'Workspace identity cannot be changed';
  end if;
  return new;
end;
$fn$;
create trigger workspace_identity_guard before update on public.workspaces
for each row execute function private.guard_workspace_identity();

create function private.guard_tenant_identity()
returns trigger language plpgsql set search_path = ''
as $fn$
begin
  if new.id is distinct from old.id or new.workspace_id is distinct from old.workspace_id then
    raise exception 'Tenant record identity cannot be changed';
  end if;
  return new;
end;
$fn$;
create trigger customers_identity_guard before update on public.customers
  for each row execute function private.guard_tenant_identity();
create trigger suppliers_identity_guard before update on public.suppliers
  for each row execute function private.guard_tenant_identity();
create trigger catalogue_identity_guard before update on public.catalogue_items
  for each row execute function private.guard_tenant_identity();
create trigger ratebook_identity_guard before update on public.rate_book_items
  for each row execute function private.guard_tenant_identity();
create trigger quotes_identity_guard before update on public.quotes
  for each row execute function private.guard_tenant_identity();
create trigger revision_identity_guard before update on public.quote_revisions
  for each row execute function private.guard_tenant_identity();
create trigger followup_identity_guard before update on public.followup_schedules
  for each row execute function private.guard_tenant_identity();
create trigger accounting_identity_guard before update on public.accounting_connections
  for each row execute function private.guard_tenant_identity();

create function private.guard_revision_lineage()
returns trigger language plpgsql set search_path = ''
as $fn$
begin
  if new.quote_id is distinct from old.quote_id or new.version is distinct from old.version then
    raise exception 'Quote revision lineage cannot be changed';
  end if;
  return new;
end;
$fn$;
create trigger revision_lineage_guard before update on public.quote_revisions
  for each row execute function private.guard_revision_lineage();

drop function public.create_quote_draft(uuid,text,text,text,jsonb);
create function public.create_quote_draft(
  p_workspace_id uuid,
  p_customer_name text,
  p_project_title text,
  p_job_address text,
  p_lines jsonb,
  p_customer_email text default null,
  p_customer_phone text default null,
  p_customer_address text default null,
  p_existing_customer_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_customer uuid;
  v_quote uuid;
  v_revision uuid;
  v_quote_number text;
  v_line jsonb;
  v_index int := 0;
begin
  if auth.uid() is null or not private.can_edit(p_workspace_id) then
    raise exception 'Not authorised for this workspace';
  end if;
  if nullif(trim(p_customer_name),'') is null or length(p_customer_name)>200 then
    raise exception 'Customer name is required (200 chars maximum)';
  end if;
  if nullif(trim(p_project_title),'') is null or length(p_project_title)>200 then
    raise exception 'Project title is required (200 chars maximum)';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or
      jsonb_array_length(p_lines) not between 1 and 100 then
    raise exception 'Quote needs between 1 and 100 lines';
  end if;
  -- All inserts run in the same transaction, preventing partial quote records.
  if p_existing_customer_id is not null then
    select id into v_customer from public.customers
      where id=p_existing_customer_id and workspace_id=p_workspace_id;
    if v_customer is null then raise exception 'Customer not found in this business'; end if;
  else
    insert into public.customers(workspace_id,name,email,phone,address)
      values(p_workspace_id,trim(p_customer_name),
        nullif(trim(coalesce(p_customer_email,'')),''),
        nullif(trim(coalesce(p_customer_phone,'')),''),
        nullif(trim(coalesce(p_customer_address,'')),''))
      returning id into v_customer;
  end if;
  v_quote_number := 'FQ-' || upper(left(replace(gen_random_uuid()::text,'-',''),10));
  insert into public.quotes(workspace_id,customer_id,quote_number,project_title,job_address)
    values(p_workspace_id,v_customer,v_quote_number,trim(p_project_title),p_job_address)
    returning id into v_quote;
  insert into public.quote_revisions(workspace_id,quote_id,version,status)
    values(p_workspace_id,v_quote,1,'draft')
    returning id into v_revision;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_index := v_index + 1;
    if jsonb_typeof(v_line) is distinct from 'object' then
      raise exception 'Invalid line';
    end if;
    insert into public.quote_lines(
      workspace_id,revision_id,sort_order,label,kind,quantity_milli,
      unit_price_cents,tax_basis
    ) values (
      p_workspace_id,v_revision,v_index,
      v_line->>'label',
      v_line->>'kind',
      (v_line->>'quantityMilli')::bigint,
      (v_line->>'unitPriceCents')::bigint,
      v_line->>'taxBasis'
    );
  end loop;
  return jsonb_build_object('quoteId',v_quote,'quoteNumber',v_quote_number,
    'revisionId',v_revision,'version',1,'editCounter',0,'customerId',v_customer);
end;
$$;

revoke all on function public.create_quote_draft(uuid,text,text,text,jsonb,text,text,text,uuid) from public,anon;
grant execute on function public.create_quote_draft(uuid,text,text,text,jsonb,text,text,text,uuid) to authenticated;

drop function public.replace_draft_lines(uuid,integer,jsonb);
create function public.replace_draft_lines(
  p_revision_id uuid, p_expected_version integer, p_lines jsonb, p_expected_edit_counter integer,
  p_project_title text default null, p_job_address text default null, p_customer_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_revision public.quote_revisions%rowtype;
  v_line jsonb;
  v_index int := 0;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select * into v_revision from public.quote_revisions
    where id=p_revision_id for update;
  if not found or not private.can_edit(v_revision.workspace_id) then
    raise exception 'Not authorised for revision';
  end if;
  if v_revision.status <> 'draft' or v_revision.version <> p_expected_version or
      v_revision.edit_counter <> p_expected_edit_counter then
    raise exception 'Revision is not an editable draft';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or
      jsonb_array_length(p_lines) not between 1 and 100 then
    raise exception 'Quote needs between 1 and 100 lines';
  end if;
  if p_project_title is not null then
    if nullif(trim(p_project_title),'') is null or length(p_project_title)>200 then
      raise exception 'Project title is required (200 characters maximum)';
    end if;
  end if;
  if p_customer_id is not null and not exists(
    select 1 from public.customers c
    where c.id=p_customer_id and c.workspace_id=v_revision.workspace_id) then
    raise exception 'Customer not found in this workspace';
  end if;
  if p_project_title is not null or p_job_address is not null or p_customer_id is not null then
    update public.quotes set
      project_title=coalesce(nullif(trim(p_project_title),''),project_title),
      job_address=coalesce(p_job_address,job_address),
      customer_id=coalesce(p_customer_id,customer_id)
    where id=v_revision.quote_id and workspace_id=v_revision.workspace_id;
  end if;
  delete from public.quote_lines
    where workspace_id=v_revision.workspace_id and revision_id=v_revision.id;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_index := v_index + 1;
    insert into public.quote_lines(
      workspace_id,revision_id,sort_order,label,kind,quantity_milli,unit_price_cents,tax_basis
    ) values (
      v_revision.workspace_id,v_revision.id,v_index,
      v_line->>'label',v_line->>'kind',
      (v_line->>'quantityMilli')::bigint,
      (v_line->>'unitPriceCents')::bigint,
      v_line->>'taxBasis'
    );
  end loop;
  update public.quote_revisions set edit_counter=edit_counter+1 where id=v_revision.id;
  return jsonb_build_object('revisionId',v_revision.id,'version',v_revision.version,
    'editCounter',v_revision.edit_counter+1,'lineCount',v_index);
end;
$$;

revoke all on function public.replace_draft_lines(uuid,integer,jsonb,integer,text,text,uuid) from public,anon;
grant execute on function public.replace_draft_lines(uuid,integer,jsonb,integer,text,text,uuid) to authenticated;

drop function public.approve_quote_revision(uuid,integer);
create function public.approve_quote_revision(p_revision_id uuid, p_expected_version integer, p_expected_edit_counter integer)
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
  if v.status <> 'draft' or v.version <> p_expected_version or
      v.edit_counter <> p_expected_edit_counter then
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

revoke all on function public.approve_quote_revision(uuid,integer,integer) from public,anon;
grant execute on function public.approve_quote_revision(uuid,integer,integer) to authenticated;
