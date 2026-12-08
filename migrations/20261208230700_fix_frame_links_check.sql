-- fix frame links check
--
-- The check in 20261208230143 used a regex repeat count of {1,492}; PostgreSQL limits a
-- bound to 255, so every insert with frame_links failed (2201B "invalid repetition count").
-- Same rule, written with two bounded runs (250 + 242 = 492 chars after "https://", i.e.
-- 500 per link), up to 3 links, newline-separated, no whitespace, <, > or ".

alter table public.entries drop constraint if exists entries_frame_links_check;

alter table public.entries
  add constraint entries_frame_links_check check (
    frame_links is null
    or frame_links ~ '^https://[^[:space:]<>"]{1,250}[^[:space:]<>"]{0,242}(\nhttps://[^[:space:]<>"]{1,250}[^[:space:]<>"]{0,242}){0,2}$'
  );
