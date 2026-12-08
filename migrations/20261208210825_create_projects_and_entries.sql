-- create projects and entries
--
-- HumAInHand Phase 1 schema: projects (one per song or video) and entries,
-- an append-only, hash-chained log per project.
--
-- Hashing uses PostgreSQL's built-in pg_catalog.sha256(bytea) (PostgreSQL 11+),
-- so no extension is needed and the trigger runs with the caller's own
-- permissions. The output is standard SHA-256, the same as pgcrypto's digest().

------------------------------------------------------------------------------
-- projects
------------------------------------------------------------------------------
create table public.projects (
  id         uuid primary key default gen_random_uuid(),
  owner_id   text not null default auth.uid(),
  title      text not null check (length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default now()
);

create index projects_owner_id_idx on public.projects (owner_id);

alter table public.projects enable row level security;

create policy "projects_select_own" on public.projects for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "projects_insert_own" on public.projects for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "projects_update_own" on public.projects for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
-- No delete policy and no delete grant: projects can't be deleted in Phase 1.

grant select on public.projects to authenticated;
grant insert (title), update (title) on public.projects to authenticated;

------------------------------------------------------------------------------
-- entries (append-only log)
------------------------------------------------------------------------------
create table public.entries (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id),
  owner_id     text not null default auth.uid(),
  seq          integer not null,
  entry_type   text not null check (entry_type in
                 ('lyric_draft', 'lyric_revision', 'video_prompt', 'video_edit', 'note')),
  source_label text not null check (source_label in ('human', 'ai_starting_point', 'mixed')),
  content      text not null check (length(content) between 1 and 100000),
  note         text check (note is null or length(note) <= 2000),
  created_at   timestamptz not null default now(),
  content_hash text not null,
  prev_hash    text not null,
  chain_hash   text not null,
  constraint entries_project_seq_key unique (project_id, seq)
);

create index entries_owner_id_idx on public.entries (owner_id);

alter table public.entries enable row level security;

create policy "entries_select_own" on public.entries for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "entries_insert_own" on public.entries for insert
  to authenticated with check (
    (select auth.uid()) = owner_id
    and project_id in (select p.id from public.projects p where p.owner_id = (select auth.uid()))
  );
-- No update or delete policies or grants: entries are append-only.

-- Table-level insert so a client that sends created_at / hashes / seq is not
-- refused; the BEFORE INSERT trigger below overwrites every server-set column.
grant select, insert on public.entries to authenticated;

------------------------------------------------------------------------------
-- Integrity triggers
------------------------------------------------------------------------------

-- BEFORE INSERT: set every server-owned column and extend the project's hash chain.
-- Runs as the inserting user (not SECURITY DEFINER), so row level security still applies.
create function public.entries_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid       text := auth.uid();
  v_project   uuid;
  v_last_seq  integer;
  v_last_hash text;
  v_ts        text;
begin
  if v_uid is null then
    raise exception 'must be signed in to add entries' using errcode = '42501';
  end if;

  -- Lock the project row so two inserts can't take the same seq.
  -- Only the owner's own project is visible/lockable here.
  select p.id into v_project
    from public.projects p
   where p.id = new.project_id
     and p.owner_id = v_uid
     for update;

  if v_project is null then
    raise exception 'project not found or not yours' using errcode = '42501';
  end if;

  select e.seq, e.chain_hash into v_last_seq, v_last_hash
    from public.entries e
   where e.project_id = new.project_id
   order by e.seq desc
   limit 1;

  -- Server values always win over anything the client sent.
  new.id         := gen_random_uuid();
  new.owner_id   := v_uid;
  new.created_at := now();
  new.seq        := coalesce(v_last_seq, 0) + 1;
  new.prev_hash  := coalesce(v_last_hash, repeat('0', 64));

  new.content_hash := encode(pg_catalog.sha256(convert_to(new.content, 'UTF8')), 'hex');

  v_ts := to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
  new.chain_hash := encode(
    pg_catalog.sha256(convert_to(new.prev_hash || new.content_hash || v_ts, 'UTF8')),
    'hex');

  return new;
end;
$$;

-- Any UPDATE, DELETE or TRUNCATE on entries is refused, for every role.
create function public.entries_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'entries are append-only' using errcode = '42501';
end;
$$;

-- Trigger functions can't be called through /rest/rpc (they return "trigger").
grant execute on function public.entries_before_insert() to authenticated;
grant execute on function public.entries_append_only() to authenticated;

create trigger entries_before_insert
  before insert on public.entries
  for each row execute function public.entries_before_insert();

create trigger entries_no_update_delete
  before update or delete on public.entries
  for each row execute function public.entries_append_only();

create trigger entries_no_truncate
  before truncate on public.entries
  for each statement execute function public.entries_append_only();
