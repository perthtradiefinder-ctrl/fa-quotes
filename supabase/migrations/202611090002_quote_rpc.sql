-- FA-Quotes migration 002: atomically create contractor drafts and revisions.
-- Dedicated staging project only. No customer messages or payment operations.
create function public.create_quote_draft(
  p_workspace_id uuid,
  p_customer_name text,
  p_project_title text,
  p_job_address text,
  p_lines jsonb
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
  insert into public.customers(workspace_id,name)
    values(p_workspace_id,trim(p_customer_name))
    returning id into v_customer;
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
    'revisionId',v_revision,'version',1);
end;
$$;
revoke all on function public.create_quote_draft(uuid,text,text,text,jsonb)
from public, anon;
grant execute on function public.create_quote_draft(uuid,text,text,text,jsonb)
to authenticated;

create function public.create_next_quote_revision(
  p_workspace_id uuid, p_quote_id uuid, p_approved_revision_id uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_prev public.quote_revisions%rowtype;
  v_next_id uuid;
  v_version int;
begin
  if auth.uid() is null or not private.can_edit(p_workspace_id) then
    raise exception 'Not authorised for this workspace';
  end if;
  select * into v_quote from public.quotes
    where id=p_quote_id and workspace_id=p_workspace_id for update;
  if not found then raise exception 'Quote not found'; end if;
  select * into v_prev from public.quote_revisions
    where id=p_approved_revision_id and quote_id=p_quote_id and workspace_id=p_workspace_id;
  if not found or v_prev.status <> 'approved' then
    raise exception 'A contractor-approved source revision is required';
  end if;
  select coalesce(max(version),0)+1 into v_version
    from public.quote_revisions
    where workspace_id=p_workspace_id and quote_id=p_quote_id;
  insert into public.quote_revisions(workspace_id,quote_id,version,status)
    values(p_workspace_id,p_quote_id,v_version,'draft')
    returning id into v_next_id;
  insert into public.quote_lines(
    workspace_id,revision_id,sort_order,label,kind,quantity_milli,
    unit_price_cents,tax_basis,internal_cost_cents)
  select workspace_id,v_next_id,sort_order,label,kind,quantity_milli,
    unit_price_cents,tax_basis,internal_cost_cents
  from public.quote_lines where workspace_id=p_workspace_id
    and revision_id=p_approved_revision_id;
  return jsonb_build_object('quoteId',p_quote_id,'revisionId',v_next_id,'version',v_version);
end;
$$;
revoke all on function public.create_next_quote_revision(uuid,uuid,uuid)
from public, anon;
grant execute on function public.create_next_quote_revision(uuid,uuid,uuid)
to authenticated;
