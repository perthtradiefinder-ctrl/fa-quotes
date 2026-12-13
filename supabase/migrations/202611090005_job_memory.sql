-- Job folders are private to a contractor workspace. Apply only after migrations 001-004.
create table public.job_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  quote_id uuid not null,
  author_id uuid not null references auth.users(id),
  note text not null check(length(trim(note)) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (workspace_id,quote_id) references public.quotes(workspace_id,id)
);

create table public.job_attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  quote_id uuid not null,
  uploaded_by uuid not null references auth.users(id),
  object_path text not null unique,
  file_name text not null check(length(trim(file_name)) between 1 and 255),
  content_type text not null check(content_type in (
    'image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'
  )),
  category text not null check(category in ('photo','receipt','document','other')),
  size_bytes bigint not null check(size_bytes between 1 and 26214400),
  created_at timestamptz not null default now(),
  foreign key (workspace_id,quote_id) references public.quotes(workspace_id,id),
  check(object_path ~ ('^'||workspace_id::text||'/'||quote_id::text||'/[A-Za-z0-9._-]+$'))
);

create index job_notes_workspace_quote on public.job_notes(workspace_id,quote_id,created_at desc);
create index job_attachments_workspace_quote on public.job_attachments(workspace_id,quote_id,created_at desc);

alter table public.job_notes enable row level security;
alter table public.job_attachments enable row level security;

create policy job_notes_select on public.job_notes for select to authenticated
  using(private.is_member(workspace_id));
create policy job_notes_insert on public.job_notes for insert to authenticated
  with check(private.can_edit(workspace_id) and author_id=auth.uid());
create policy job_attachments_select on public.job_attachments for select to authenticated
  using(private.is_member(workspace_id));
create policy job_attachments_insert on public.job_attachments for insert to authenticated
  with check(private.can_edit(workspace_id) and uploaded_by=auth.uid());
create policy job_attachments_delete on public.job_attachments for delete to authenticated
  using(private.can_edit(workspace_id));

revoke all on public.job_notes,public.job_attachments from anon,authenticated;
grant select,insert on public.job_notes to authenticated;
grant select,insert,delete on public.job_attachments to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'job-files','job-files',false,26214400,
  array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']
)
on conflict (id) do update set
  name=excluded.name,
  public=false,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

create policy job_files_select on storage.objects for select to authenticated
  using(bucket_id='job-files' and exists(
    select 1 from public.quotes q
    where q.id::text=(storage.foldername(name))[2]
      and q.workspace_id::text=(storage.foldername(name))[1]
      and private.is_member(q.workspace_id)
  ));
create policy job_files_insert on storage.objects for insert to authenticated
  with check(bucket_id='job-files' and exists(
    select 1 from public.quotes q
    where q.id::text=(storage.foldername(name))[2]
      and q.workspace_id::text=(storage.foldername(name))[1]
      and private.can_edit(q.workspace_id)
  ));
create policy job_files_delete on storage.objects for delete to authenticated
  using(bucket_id='job-files' and exists(
    select 1 from public.quotes q
    where q.id::text=(storage.foldername(name))[2]
      and q.workspace_id::text=(storage.foldername(name))[1]
      and private.can_edit(q.workspace_id)
  ));

grant usage on schema storage to authenticated;
grant select,insert,delete on storage.objects to authenticated;
