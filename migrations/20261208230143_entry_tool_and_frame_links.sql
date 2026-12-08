-- entry tool and frame links
--
-- Phase 3: two optional, append-only columns on entries.
--   tool        : the tool used, e.g. "Pixverse", "Suno" (max 40 chars)
--   frame_links : up to 3 https:// image URLs, newline-separated (each max 500 chars)
-- Neither is part of the hash recipe (content_hash / chain_hash are unchanged), so they are
-- append-only (updates stay blocked) but NOT covered by the hash chain.

alter table public.entries
  add column tool text
    check (tool is null or length(btrim(tool)) between 1 and 40),
  add column frame_links text
    check (
      frame_links is null
      or frame_links ~ '^https://[^[:space:]<>"]{1,492}(\nhttps://[^[:space:]<>"]{1,492}){0,2}$'
    );

-- Signed-in owners already have table-level select/insert on entries, which covers the new
-- columns. Signed-out readers see entries only through RLS limited to published projects;
-- the security_invoker view below reads these two columns as the caller, so anon needs
-- column-level select on them (the same pattern as Phase 2; still no owner_id, no writes).
grant select (tool, frame_links) on public.entries to anon;

-- Add the columns to the public view (new columns go at the end; the view keeps
-- security_invoker and its existing grants).
create or replace view public.public_entries with (security_invoker = true) as
  select p.public_slug,
         e.seq, e.entry_type, e.source_label, e.content, e.note,
         e.created_at, e.content_hash, e.prev_hash, e.chain_hash,
         e.tool, e.frame_links
    from public.entries e
    join public.projects p on p.id = e.project_id
   where p.is_public;
