-- public proof pages
--
-- Phase 2: an owner can publish a project as a read-only proof page at /p/<public_slug>.
-- Signed-out visitors (anon) can read ONLY published projects and their entries, and only
-- the columns a proof page needs (never owner_id). Entries stay append-only; nothing here
-- changes how hashes are computed.

------------------------------------------------------------------------------
-- New project columns
------------------------------------------------------------------------------
alter table public.projects
  add column is_public   boolean not null default false,
  add column public_slug text unique check (public_slug is null or public_slug ~ '^[0-9a-f]{12}$');

-- Owners may now change is_public (title was already allowed). public_slug is server-set.
grant update (is_public) on public.projects to authenticated;

-- BEFORE UPDATE: keep server-owned columns fixed and give a project its slug the first
-- time it is published. The slug never changes afterwards, so shared links keep working
-- after unpublish + republish. Runs as the caller (not SECURITY DEFINER).
create function public.projects_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id          := old.id;
  new.owner_id    := old.owner_id;
  new.created_at  := old.created_at;
  new.public_slug := old.public_slug;
  if new.is_public and new.public_slug is null then
    -- 12 hex chars (48 random bits) from the built-in gen_random_uuid(); no extension needed.
    new.public_slug := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  end if;
  return new;
end;
$$;

grant execute on function public.projects_before_update() to authenticated;

create trigger projects_before_update
  before update on public.projects
  for each row execute function public.projects_before_update();

------------------------------------------------------------------------------
-- Signed-out read access: published projects only, needed columns only
------------------------------------------------------------------------------
create index projects_public_idx on public.projects (is_public) where is_public;

create policy "projects_select_published_anon" on public.projects for select
  to anon using (is_public);

create policy "entries_select_published_anon" on public.entries for select
  to anon using (
    project_id in (select p.id from public.projects p where p.is_public)
  );

-- Column-level grants: anon can never read owner_id (or entries.id).
grant select (id, title, created_at, is_public, public_slug) on public.projects to anon;
grant select (project_id, seq, entry_type, source_label, content, note,
              created_at, content_hash, prev_hash, chain_hash) on public.entries to anon;

------------------------------------------------------------------------------
-- Read-only views the proof page uses (security_invoker: the caller's RLS applies)
------------------------------------------------------------------------------
create view public.public_projects with (security_invoker = true) as
  select p.public_slug, p.title, p.created_at
    from public.projects p
   where p.is_public;

create view public.public_entries with (security_invoker = true) as
  select p.public_slug,
         e.seq, e.entry_type, e.source_label, e.content, e.note,
         e.created_at, e.content_hash, e.prev_hash, e.chain_hash
    from public.entries e
    join public.projects p on p.id = e.project_id
   where p.is_public;

grant select on public.public_projects to anon, authenticated;
grant select on public.public_entries to anon, authenticated;
-- No insert, update or delete for anon anywhere.
