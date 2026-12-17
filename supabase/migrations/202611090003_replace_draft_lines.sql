-- Staging-only atomic draft replacement.
-- Required for editing a saved draft without exposing partial line sets.
create function public.replace_draft_lines(
  p_revision_id uuid, p_expected_version integer, p_lines jsonb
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
  if v_revision.status <> 'draft' or v_revision.version <> p_expected_version then
    raise exception 'Revision is not an editable draft';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or
      jsonb_array_length(p_lines) not between 1 and 100 then
    raise exception 'Quote needs between 1 and 100 lines';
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
  return jsonb_build_object('revisionId',v_revision.id,'version',v_revision.version,'lineCount',v_index);
end;
$$;
revoke all on function public.replace_draft_lines(uuid,integer,jsonb) from public,anon;
grant execute on function public.replace_draft_lines(uuid,integer,jsonb) to authenticated;
