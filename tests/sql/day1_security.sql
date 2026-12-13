\set ON_ERROR_STOP on
-- All statements execute only on CI's temporary postgres service.
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.workspaces(id,name,abn,created_by) values
  ('11111111-1111-4111-8111-111111111111','A Paving','12345678901','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select test.ok((select count(*)=1 from public.workspace_memberships where workspace_id='11111111-1111-4111-8111-111111111111' and role='owner'),
  'bootstrap creates correct contractor membership');
insert into public.customers(id,workspace_id,name) values
  ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','Alice Customer');
insert into public.rate_book_items(workspace_id,label,kind,unit,unit_price_cents,tax_basis,internal_cost_cents)
  values ('11111111-1111-4111-8111-111111111111','Flagstone supply','supply','m2',450000,'inclusive',200000);
select test.ok((select count(*)=1 from public.rate_book_items where workspace_id='11111111-1111-4111-8111-111111111111'),
  'contractor A can create private rates');
insert into public.suppliers(workspace_id,name,website)
  values ('11111111-1111-4111-8111-111111111111','Supplier A','https://supplier-a.example');
select test.ok((select count(*)=1 from public.suppliers
  where workspace_id='11111111-1111-4111-8111-111111111111'), 'contractor A can save suppliers');
update public.rate_book_items set unit_price_cents=451000
  where workspace_id='11111111-1111-4111-8111-111111111111';
select test.ok((select unit_price_cents=451000 from public.rate_book_items
  where workspace_id='11111111-1111-4111-8111-111111111111'), 'contractor A can edit a saved price');
update public.workspaces set contact_email='owner@a.example',contact_phone='0400000000'
  where id='11111111-1111-4111-8111-111111111111';
select test.ok((select contact_email='owner@a.example' from public.workspaces
  where id='11111111-1111-4111-8111-111111111111'), 'workspace owner can save business contact details');
select test.must_reject(
  'update public.workspaces set created_by=''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'' where id=''11111111-1111-4111-8111-111111111111''',
  'original workspace creator identity is immutable');

select (result->>'quoteId')::uuid as qa, (result->>'revisionId')::uuid as ra
from (
  select public.create_quote_draft(
    '11111111-1111-4111-8111-111111111111',
    'Quote customer', 'Residential paving', 'Tapping WA',
    '[{"label":"Supply and install pavers","kind":"supply","quantityMilli":1000,"unitPriceCents":450000,"taxBasis":"inclusive"},
      {"label":"Installation labour","kind":"installation","quantityMilli":1000,"unitPriceCents":45000,"taxBasis":"inclusive"}]'::jsonb
  ) as result
) s \gset
select test.ok((select count(*)=2 from public.quote_lines where revision_id=:'ra'::uuid), 'atomic draft creation includes both lines');
select test.ok((select status='draft' from public.quote_revisions where id=:'ra'::uuid), 'quote starts as draft');
select test.ok(private.can_edit('11111111-1111-4111-8111-111111111111'), 'contractor A has edit privileges');

-- Direct database writes cannot forge approval.
select test.must_reject(
  format('update public.quote_revisions set status=%L where id=%L::uuid','approved',:'ra'),
  'direct revision approval update is denied');

set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
insert into public.workspaces(id,name,created_by) values
  ('22222222-2222-4222-8222-222222222222','B Paving','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.customers(id,workspace_id,name) values
  ('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','Bob Customer');
select test.ok((select count(*)=1 from public.workspaces), 'tenant B cannot read tenant A workspace');
select test.ok((select count(*)=1 from public.customers), 'tenant B cannot read tenant A customer');
select test.ok((select count(*)=0 from public.rate_book_items), 'tenant B cannot read tenant A rate book');
select test.ok((select count(*)=0 from public.suppliers), 'tenant B cannot read tenant A suppliers');
update public.workspaces set name='Intruder Business'
  where id='11111111-1111-4111-8111-111111111111';
select test.ok((select count(*)=1 from public.workspaces where name='B Paving'),
  'cross-tenant workspace update cannot modify contractor A');
select test.ok((select count(*)=0 from public.quote_revisions), 'tenant B cannot read tenant A drafts');
select test.ok(not private.is_member('11111111-1111-4111-8111-111111111111'), 'tenant B not a member of tenant A');

select test.must_reject(
  'insert into public.customers(workspace_id,name) values (''11111111-1111-4111-8111-111111111111'',''Intruder'')',
  'tenant B cannot insert a customer into tenant A');
select test.must_reject(
  format('select public.approve_quote_revision(%L::uuid,1,0)',:'ra'),
  'tenant B cannot approve tenant A quote');
select test.must_reject(
  format('insert into public.quotes(workspace_id,customer_id,quote_number,project_title) values (%L::uuid,%L::uuid,%L,%L)',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333','CROSS-TENANT','Injection'),
  'composite FK denies cross-workspace customer reference');
select test.must_reject(
  format('select public.replace_draft_lines(%L::uuid,1,%L::jsonb,0)',
    :'ra','[{"label":"Tampered","kind":"other","quantityMilli":1000,"unitPriceCents":1,"taxBasis":"inclusive"}]'),
  'tenant B cannot modify tenant A draft by RPC');

set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select test.ok((public.create_quote_draft(
  p_workspace_id => '11111111-1111-4111-8111-111111111111',
  p_customer_name => 'Alice Customer',
  p_project_title => 'Repeat customer job',
  p_job_address => 'Carramar WA',
  p_lines => '[{"label":"Repaving","kind":"installation","quantityMilli":1000,"unitPriceCents":11000,"taxBasis":"inclusive"}]'::jsonb,
  p_existing_customer_id => '33333333-3333-4333-8333-333333333333'
)->>'customerId')::uuid='33333333-3333-4333-8333-333333333333',
  'new quote can reuse an existing customer within the workspace');
select test.must_reject(
  format('select public.create_quote_draft(%L::uuid,%L,%L,%L,%L::jsonb,null,null,null,%L::uuid)',
    '11111111-1111-4111-8111-111111111111','Wrong','Bad customer','Perth',
    '[{"label":"Job","kind":"supply","quantityMilli":1000,"unitPriceCents":100,"taxBasis":"inclusive"}]',
    '44444444-4444-4444-8444-444444444444'),
  'existing customer from another workspace cannot be attached');
select test.ok((public.replace_draft_lines(
  :'ra'::uuid,1,
  '[{"label":"Supply and installation","kind":"installation","quantityMilli":1000,"unitPriceCents":450000,"taxBasis":"inclusive"},
    {"label":"Additional preparation","kind":"preparation","quantityMilli":1000,"unitPriceCents":45000,"taxBasis":"inclusive"}]'::jsonb,0
)->>'editCounter')::integer=1, 'contractor can save revised draft lines with version increment');
select test.must_reject(
  format('select public.replace_draft_lines(%L::uuid,1,%L::jsonb,0)',:'ra',
    '[{"label":"Stale","kind":"other","quantityMilli":1000,"unitPriceCents":1,"taxBasis":"inclusive"}]'),
  'stale draft save rejected by optimistic concurrency');
select test.must_reject(
  format('select public.approve_quote_revision(%L::uuid,1,0)',:'ra'),
  'stale draft cannot be approved without current edit counter');

select test.must_reject(
  format('select public.replace_draft_lines(%L::uuid,1,%L::jsonb,1,%L,%L,%L::uuid)',
    :'ra',
    '[{"label":"Cannot change","kind":"other","quantityMilli":1000,"unitPriceCents":500,"taxBasis":"inclusive"}]',
    'Wrong customer','Perth','44444444-4444-4444-8444-444444444444'),
  'draft cannot attach a customer from another workspace');
select test.ok((public.replace_draft_lines(
  :'ra'::uuid,1,
  '[{"label":"Supply and installation","kind":"installation","quantityMilli":1000,"unitPriceCents":450000,"taxBasis":"inclusive"},
    {"label":"Additional preparation","kind":"preparation","quantityMilli":1000,"unitPriceCents":45000,"taxBasis":"inclusive"}]'::jsonb,
  1,'Revised residential paving','Carramar WA',
  '33333333-3333-4333-8333-333333333333'
)->>'editCounter')::integer=2,
  'saving job title, address, customer and line items is one version-guarded operation');
select public.approve_quote_revision(:'ra'::uuid,1,2) as approved_json \gset
-- Approved response and database freeze are authoritative. No cost/margin fields in payload.
select test.ok((approved_payload->>'grossCents')::numeric=495000
  and (approved_payload->>'netCents')::numeric=450000
  and (approved_payload->>'gstCents')::numeric=45000,
  'AUD 4500 + 450 equals 4950 including GST, 450 GST')
from public.quote_revisions where id=:'ra'::uuid;
select test.ok(approved_payload->>'customerName'='Alice Customer'
  and approved_payload->>'contractorName'='A Paving'
  and approved_payload->>'projectTitle'='Revised residential paving'
  and approved_payload->>'siteAddress'='Carramar WA',
  'latest customer, job and business details frozen in approval snapshot')
from public.quote_revisions where id=:'ra'::uuid;
select test.ok(not (approved_payload::text ~* 'internal_cost|margin|profit'),
  'customer export excludes cost and margin fields')
from public.quote_revisions where id=:'ra'::uuid;
update public.customers set name='Customer updated later'
  where id='33333333-3333-4333-8333-333333333333';
update public.workspaces set name='A Paving New Name'
  where id='11111111-1111-4111-8111-111111111111';
select test.ok((approved_payload->>'customerName')='Alice Customer'
  and (approved_payload->>'contractorName')='A Paving',
  'approved customer and contractor details remain unchanged after editing live records')
from public.quote_revisions where id=:'ra'::uuid;

select test.must_reject(
  format('select public.approve_quote_revision(%L::uuid,1,2)',:'ra'),
  'reapproval of an approved revision denied');
update public.quote_revisions set notes='tamper' where id=:'ra'::uuid;
select test.ok((select notes is null from public.quote_revisions where id=:'ra'::uuid),
  'approved revision notes remain immutable even when RLS silently filters update');
select test.must_reject(
  format('delete from public.quote_lines where revision_id=%L::uuid',:'ra'),
  'approved line deletion denied');
select test.must_reject(
  format('update public.quote_lines set unit_price_cents=1 where revision_id=%L::uuid',:'ra'),
  'approved line price update denied');

insert into public.job_notes(workspace_id,quote_id,author_id,note)
values ('11111111-1111-4111-8111-111111111111',:'qa'::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Customer prefers sandstone pavers.');
insert into storage.objects(bucket_id,name)
values ('job-files','11111111-1111-4111-8111-111111111111/'||:'qa'||'/photo-1.jpg');
insert into public.job_attachments(
  workspace_id,quote_id,uploaded_by,object_path,file_name,content_type,category,size_bytes
) values (
  '11111111-1111-4111-8111-111111111111',:'qa'::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111/'||:'qa'||'/photo-1.jpg',
  'site photo.jpg','image/jpeg','photo',1024
);
select test.ok(not (select public from storage.buckets where id='job-files'),
  'job file bucket is private');
select test.ok((select count(*)=1 from public.job_notes where quote_id=:'qa'::uuid)
  and (select count(*)=1 from public.job_attachments where quote_id=:'qa'::uuid),
  'workspace member can save a job note and attachment record');

select (result->>'revisionId')::uuid as rb, (result->>'version')::int as vb
from (select public.create_next_quote_revision(
  '11111111-1111-4111-8111-111111111111',:'qa'::uuid,:'ra'::uuid) result) s \gset
select test.ok(:'vb'::int=2 and
  (select count(*)=2 from public.quote_lines where revision_id=:'rb'::uuid)
  and (select status='draft' from public.quote_revisions where id=:'rb'::uuid),
  'new version clones lines as an editable draft');
select test.ok((select (approved_payload->>'grossCents')::int=495000 from public.quote_revisions where id=:'ra'::uuid),
  'original approved revision remains unchanged after cloning');
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select test.ok((select count(*)=0 from public.quote_lines where revision_id=:'ra'::uuid),
  'tenant B cannot read approved line details');
select test.ok((select count(*)=0 from public.quote_revisions where quote_id=:'qa'::uuid),
  'tenant B cannot read approved quote snapshots');
select test.ok((select count(*)=0 from public.job_notes where quote_id=:'qa'::uuid)
  and (select count(*)=0 from public.job_attachments where quote_id=:'qa'::uuid)
  and (select count(*)=0 from storage.objects where bucket_id='job-files'),
  'tenant B cannot read another contractor job folder or files');
select test.must_reject(
  format('insert into public.job_notes(workspace_id,quote_id,author_id,note) values (%L::uuid,%L::uuid,%L::uuid,%L)',
    '11111111-1111-4111-8111-111111111111',:'qa',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Cross-tenant note'),
  'tenant B cannot add notes to another contractor job');
select test.must_reject(
  format('insert into storage.objects(bucket_id,name) values (%L,%L)',
    'job-files','11111111-1111-4111-8111-111111111111/'||:'qa'||'/intruder.jpg'),
  'tenant B cannot upload into another contractor job folder');
reset role;
select 'FA-Quotes Day 1 SQL security suite: all assertions passed' as result;
