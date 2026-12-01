-- AGI Studio, the video studio (2026-11-29, the owner: "can you completely redesign the whole AGI studio, it will just pure
-- video generation will be marketed as the cheapest seedance 2.5 4k $0.09/s … add all the models with complete tools … make
-- it user friendly and easy to use"; the owner's choices: "Everything at cost", "Smart groups", "Replace them, keep the
-- data", "Keep USDG credits").
-- At agi1.app/studio (and studio.agi1.app) someone 18+ with a connected wallet makes videos from words, pictures, clips and
-- sound with the studio's video models, paid in the credits AGI Studio already has (1 credit = 1 cent, bought with USDG
-- from the person's OWN wallet app: supabase/influencers.sql's agi1_credits, inf_spend and inf_refund). Our server does the
-- rest (server/vid-api.js, server/vid-jobs.js); this file gives it what it needs from the database.
--
-- Before running it (once, in the Supabase project that SUPABASE_URL points to): supabase/studio.sql and
-- supabase/influencers.sql must have been run (this file uses their credits, their bans and their storage bucket).
-- Then: SQL Editor → New query → paste all of this → Run. It ends by showing videos_ready = 1.
-- It only ADDS tables and functions (named agi1_vid… / vid_…). Running it again changes nothing that's saved. Nothing of
-- AGI Studio's influencers, photos or 3D models is changed or deleted: they stay where they are.
--
-- What's kept, and why (only the server's secret key can read or change any of it):
--   agi1_vid_jobs     each video asked for: a scrambled code of its wallet (never the address), the tool and model picked,
--                     its words and settings (length, size, shape, which uploads it used), the credits it cost and what it
--                     cost the studio, where it is at the video service (its task id: never shown to anyone) and its
--                     progress, why it couldn't be made, and once made its file's size, parts and shape. Deleted by its
--                     maker: its row goes a week later, its files at once. Its files are kept STUDIO_VIDEO_KEEP_DAYS days.
--   agi1_vid_uploads  each picture, clip or sound uploaded for a video: its wallet code, its kind and type, its size and
--                     length, and whether the AI check passed it (the files are deleted after 2 days)
-- Never an address, a transaction, an IP address or anything else about anyone.

create table if not exists public.agi1_vid_jobs (
  id          text        primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  wallet_code text        not null check (char_length(wallet_code) between 16 and 64),
  tool        text        not null check (tool in ('text', 'image', 'frames', 'refs', 'motion', 'audio', 'edit', 'extend', 'upscale')),
  model       text        not null check (model ~ '^[a-z0-9-]{2,24}$'),          -- the model picked (or 'upscale')
  route       text        not null check (route ~ '^[a-z0-9-]{2,24}$'),          -- the route it went through (ours, not the service's)
  prompt      text        check (char_length(prompt) <= 15000),
  settings    jsonb       not null default '{}'::jsonb,                           -- its uploads and what the page showed
  seconds     integer     not null check (seconds between 1 and 120),
  res         text        not null check (res in ('480p', '720p', '768p', '1080p', '2k', '4k')),
  ratio       text        check (ratio in ('16:9', '9:16', '1:1', '4:3', '3:4', '21:9')),
  draft       boolean     not null default false,                                -- Seedance 2.5 Pro's 480p draft
  from_job    text        check (from_job ~ '^[A-Za-z0-9_-]{22}$'),              -- extended, upscaled or finished from it
  cost        integer     not null check (cost between 1 and 100000),           -- credits
  usd         numeric     not null check (usd >= 0),                             -- what it costs the studio
  status      text        not null default 'queued' check (status in ('queued', 'making', 'saving', 'done', 'failed', 'deleted', 'expired')),
  task        text        check (task ~ '^task_[A-Za-z0-9]{6,80}$'),
  progress    smallint    check (progress between 0 and 100),
  tries       smallint    not null default 0,
  error       text        check (char_length(error) <= 40),
  detail      text        check (char_length(detail) <= 240),                    -- the service's own words, for the owner
  request     jsonb,                                                             -- what was sent (our server's only: never shown)
  bytes       bigint      check (bytes >= 0),
  saved       bigint      not null default 0 check (saved >= 0),                 -- bytes copied so far (in parts)
  parts       smallint    check (parts between 1 and 200),
  part_size   integer     check (part_size between 1000000 and 50000000),
  mime        text        check (char_length(mime) <= 40),
  tagged      boolean     not null default false,                                -- our hidden "AI-generated" tag at its end
  c2pa        boolean     not null default false,                                -- it carries its maker's C2PA Content Credentials (kept as they are)
  poster      boolean     not null default false,
  frame       boolean     not null default false,                                -- its last frame (for Extend)
  checked     boolean     not null default false,                                -- the AI check passed it
  lease_until timestamptz,
  checked_at  timestamptz,                                                       -- the service was last asked about it
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  sent_at     timestamptz,
  done_at     timestamptz,
  deleted_at  timestamptz
);
alter table public.agi1_vid_jobs add column if not exists request jsonb;
alter table public.agi1_vid_jobs add column if not exists tagged boolean not null default false;
alter table public.agi1_vid_jobs add column if not exists c2pa boolean not null default false;
create index if not exists agi1_vid_jobs_due on public.agi1_vid_jobs (checked_at nulls first) where status in ('queued', 'making', 'saving');
create index if not exists agi1_vid_jobs_mine on public.agi1_vid_jobs (wallet_code, created_at desc);
create index if not exists agi1_vid_jobs_day on public.agi1_vid_jobs (created_at);

create table if not exists public.agi1_vid_uploads (
  id          text        primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  wallet_code text        not null check (char_length(wallet_code) between 16 and 64),
  kind        text        not null check (kind in ('image', 'video', 'audio')),
  ext         text        not null check (ext in ('jpg', 'mp4', 'mov', 'webm', 'mp3', 'wav', 'm4a', 'ogg')),
  bytes       integer     not null check (bytes between 1000 and 50000000),
  seconds     numeric     check (seconds > 0 and seconds <= 60),
  status      text        not null default 'open' check (status in ('open', 'ok', 'refused')),
  why         text        check (char_length(why) <= 40),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists agi1_vid_uploads_wallet on public.agi1_vid_uploads (wallet_code, created_at);

-- (2026-11-30) Edit, a tool added after this file was first written: a table made before it learns its name too (this
-- replaces only the list of tools a video may have been made with; nothing saved changes)
alter table public.agi1_vid_jobs drop constraint if exists agi1_vid_jobs_tool_check;
alter table public.agi1_vid_jobs add constraint agi1_vid_jobs_tool_check
  check (tool in ('text', 'image', 'frames', 'refs', 'motion', 'audio', 'edit', 'extend', 'upscale'));

alter table public.agi1_vid_jobs enable row level security;
alter table public.agi1_vid_uploads enable row level security;
revoke all on table public.agi1_vid_jobs, public.agi1_vid_uploads from anon, authenticated;

-- ---------- a video asked for ----------
-- Its credits spent (this month's free ones first, then bonus ones, then bought ones: inf_spend) and its row kept, unless:
-- 'bad' (its details), 'banned' (the team banned the wallet), 'too_many' (p_active_cap of its videos are being made already),
-- 'cooldown' (3 of its videos were refused by the AI checks today), 'busy_day' (the whole site's p_day_cap videos today),
-- 'short' (not enough credits: with what it has), 'taken'. → {"ok": true, "credits": {paid, free, bonus}} or {"ok": false, why}
drop function if exists public.vid_start(text, text, text, text, text, text, jsonb, integer, text, text, boolean, text, integer, numeric, integer, integer);
create or replace function public.vid_start(p_id text, p_wallet text, p_tool text, p_model text, p_route text, p_prompt text,
  p_settings jsonb, p_seconds integer, p_res text, p_ratio text, p_draft boolean, p_from text, p_cost integer, p_usd numeric,
  p_request jsonb, p_active_cap integer, p_day_cap integer)
returns json
language plpgsql
set search_path = public
as $$
declare
  s json;
begin
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{22}$' or p_wallet is null or char_length(p_wallet) not between 16 and 64
     or p_tool is null or p_model is null or p_route is null or p_seconds is null or p_res is null or p_cost is null
     or p_cost not between 1 and 100000 or p_usd is null or p_usd < 0 or p_active_cap is null or p_active_cap < 1
     or p_day_cap is null or p_day_cap < 1 or (p_from is not null and p_from !~ '^[A-Za-z0-9_-]{22}$') then
    return json_build_object('ok', false, 'why', 'bad');
  end if;
  perform pg_advisory_xact_lock(hashtext('agi1-vid:' || p_wallet));
  if exists (select 1 from agi1_inf_bans b where b.wallet_code = p_wallet and b.lifted_at is null) then
    return json_build_object('ok', false, 'why', 'banned');
  end if;
  if (select count(*) from agi1_vid_jobs where wallet_code = p_wallet and status in ('queued', 'making', 'saving')) >= p_active_cap then
    return json_build_object('ok', false, 'why', 'too_many');
  end if;
  if (select count(*) from agi1_vid_jobs where wallet_code = p_wallet and status = 'failed' and error = 'refused'
      and created_at > now() - interval '1 day') >= 3 then
    return json_build_object('ok', false, 'why', 'cooldown');
  end if;
  if (select count(*) from agi1_vid_jobs where created_at > now() - interval '1 day') >= p_day_cap then
    return json_build_object('ok', false, 'why', 'busy_day');
  end if;
  if p_from is not null and not exists (select 1 from agi1_vid_jobs where id = p_from and wallet_code = p_wallet and status = 'done') then
    return json_build_object('ok', false, 'why', 'from');
  end if;
  s := inf_spend(p_wallet, p_cost, 'vid:' || p_id);
  if (s->>'ok')::boolean is not true then return s; end if;
  insert into agi1_vid_jobs (id, wallet_code, tool, model, route, prompt, settings, seconds, res, ratio, draft, from_job, cost, usd, request)
  values (p_id, p_wallet, p_tool, p_model, p_route, p_prompt, coalesce(p_settings, '{}'::jsonb), p_seconds, p_res, p_ratio,
    coalesce(p_draft, false), p_from, p_cost, p_usd, p_request);
  return json_build_object('ok', true, 'credits', json_build_object('paid', (s->>'paid')::integer, 'free', (s->>'free')::integer, 'bonus', (s->>'bonus')::integer));
end;
$$;

create or replace function public.vid_get(p_id text)
returns json
language sql
stable
set search_path = public
as $$
  select row_to_json(j) from (select * from agi1_vid_jobs where id = p_id) j;
$$;

-- Sent to the video service: its task (status 'making'), or (p_task null) one more try later (status stays 'queued')
create or replace function public.vid_sent(p_id text, p_task text)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  if p_task is not null and p_task !~ '^task_[A-Za-z0-9]{6,80}$' then return false; end if;
  update agi1_vid_jobs set task = coalesce(p_task, task), status = case when p_task is null then status else 'making' end,
    tries = case when p_task is null then tries + 1 else tries end, sent_at = case when p_task is null then sent_at else now() end,
    checked_at = now(), updated_at = now()
  where id = p_id and status = 'queued';
  return found;
end;
$$;

-- Asked about at the video service: its progress (and 'saving' once it's made)
create or replace function public.vid_step(p_id text, p_status text, p_progress integer)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  if p_status not in ('making', 'saving') then return false; end if;
  update agi1_vid_jobs set status = p_status, progress = case when p_progress between 0 and 100 then p_progress else progress end,
    checked_at = now(), updated_at = now()
  where id = p_id and status in ('making', 'saving');
  return found;
end;
$$;

-- One server copy at a time works on a video (its file copied, its checks): true when this one may, for p_secs
create or replace function public.vid_lease(p_id text, p_secs integer)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  update agi1_vid_jobs set lease_until = now() + make_interval(secs => greatest(1, least(p_secs, 120)))
  where id = p_id and status in ('queued', 'making', 'saving') and (lease_until is null or lease_until < now());
  return found;
end;
$$;

-- Its file being copied: its size, its parts and how much is in
-- (2026-11-30: p_c2pa, whether it carries its maker's C2PA Content Credentials; those videos are kept byte for byte, untagged)
drop function if exists public.vid_saving(text, bigint, integer, integer, bigint, text);
drop function if exists public.vid_saving(text, bigint, integer, integer, bigint, text, boolean);
create or replace function public.vid_saving(p_id text, p_bytes bigint, p_parts integer, p_part_size integer, p_saved bigint, p_mime text,
  p_tagged boolean, p_c2pa boolean default false)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  update agi1_vid_jobs set status = 'saving', bytes = p_bytes, parts = p_parts, part_size = p_part_size, saved = p_saved,
    mime = left(p_mime, 40), tagged = coalesce(p_tagged, false), c2pa = coalesce(p_c2pa, false), checked_at = now(), updated_at = now()
  where id = p_id and status in ('making', 'saving');
  return found;
end;
$$;

-- Made, copied and looked at: shown to its maker
create or replace function public.vid_done(p_id text, p_poster boolean, p_frame boolean, p_checked boolean)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  update agi1_vid_jobs set status = 'done', poster = coalesce(p_poster, false), frame = coalesce(p_frame, false),
    checked = coalesce(p_checked, false), progress = 100, lease_until = null, done_at = now(), updated_at = now()
  where id = p_id and status = 'saving';
  return found;
end;
$$;

-- Couldn't be made: why, the service's own words (for the owner), and its credits given back (p_refund)
create or replace function public.vid_fail(p_id text, p_error text, p_detail text, p_refund boolean)
returns json
language plpgsql
set search_path = public
as $$
declare
  back boolean := false;
begin
  update agi1_vid_jobs set status = 'failed', error = left(coalesce(p_error, 'failed'), 40), detail = left(p_detail, 240),
    lease_until = null, updated_at = now()
  where id = p_id and status in ('queued', 'making', 'saving');
  if not found then return json_build_object('ok', false); end if;
  if coalesce(p_refund, true) then back := inf_refund('vid:' || p_id); end if;
  return json_build_object('ok', true, 'refunded', back);
end;
$$;

-- The videos the clock looks at next: those waiting the longest since the service was last asked
create or replace function public.vid_due(p_limit integer)
returns text[]
language sql
stable
set search_path = public
as $$
  select coalesce(array_agg(id), '{}') from (
    select id from agi1_vid_jobs where status in ('queued', 'making', 'saving') and (lease_until is null or lease_until < now())
    order by checked_at nulls first limit greatest(1, least(p_limit, 50))
  ) d;
$$;

-- A wallet's own videos, newest first (p_before: older than that, for "Load more")
create or replace function public.vid_mine(p_wallet text, p_limit integer, p_before timestamptz)
returns json
language sql
stable
set search_path = public
as $$
  select coalesce(json_agg(row_to_json(j) order by j.created_at desc), '[]'::json) from (
    select id, tool, model, route, prompt, settings, seconds, res, ratio, draft, from_job, cost, status, progress, error, bytes,
      parts, part_size, mime, poster, frame, c2pa, created_at, sent_at, done_at
    from agi1_vid_jobs where wallet_code = p_wallet and status not in ('deleted') and (p_before is null or created_at < p_before)
    order by created_at desc limit greatest(1, least(p_limit, 100))
  ) j;
$$;

-- Some of a wallet's videos (the page asking how they're going): only its own
create or replace function public.vid_some(p_wallet text, p_ids text[])
returns json
language sql
stable
set search_path = public
as $$
  select coalesce(json_agg(row_to_json(j)), '[]'::json) from (
    select id, tool, model, route, prompt, settings, seconds, res, ratio, draft, from_job, cost, status, progress, error, bytes,
      parts, part_size, mime, poster, frame, c2pa, created_at, sent_at, done_at, task is not null as sent, checked_at, lease_until
    from agi1_vid_jobs where wallet_code = p_wallet and id = any (p_ids[1:40])
  ) j;
$$;

-- Deleted by its maker: off every page at once (its files are deleted by our server), its row a week later. Never while
-- it's being made ('making'). → {"ok": true, "parts": n} or {"ok": false, "why": "gone" | "making"}
create or replace function public.vid_delete(p_id text, p_wallet text)
returns json
language plpgsql
set search_path = public
as $$
declare
  j agi1_vid_jobs%rowtype;
begin
  select * into j from agi1_vid_jobs where id = p_id and wallet_code = p_wallet for update;
  if not found or j.status in ('deleted', 'expired') then return json_build_object('ok', false, 'why', 'gone'); end if;
  if j.status in ('queued', 'making', 'saving') then return json_build_object('ok', false, 'why', 'making'); end if;
  update agi1_vid_jobs set status = 'deleted', deleted_at = now(), updated_at = now() where id = p_id;
  return json_build_object('ok', true, 'parts', coalesce(j.parts, 0));
end;
$$;

-- ---------- uploads ----------
create or replace function public.vid_upload_open(p_id text, p_wallet text, p_kind text, p_ext text, p_bytes integer, p_seconds numeric, p_per_day integer)
returns json
language plpgsql
set search_path = public
as $$
begin
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{22}$' or p_wallet is null or char_length(p_wallet) not between 16 and 64
     or p_kind not in ('image', 'video', 'audio') or p_bytes is null or p_bytes not between 1000 and 50000000
     or (p_seconds is not null and (p_seconds <= 0 or p_seconds > 60)) or p_per_day is null or p_per_day < 1 then
    return json_build_object('ok', false, 'why', 'bad');
  end if;
  perform pg_advisory_xact_lock(hashtext('agi1-vid-up:' || p_wallet));
  if exists (select 1 from agi1_inf_bans b where b.wallet_code = p_wallet and b.lifted_at is null) then
    return json_build_object('ok', false, 'why', 'banned');
  end if;
  if (select count(*) from agi1_vid_uploads where wallet_code = p_wallet and created_at > now() - interval '1 day') >= p_per_day then
    return json_build_object('ok', false, 'why', 'too_many');
  end if;
  insert into agi1_vid_uploads (id, wallet_code, kind, ext, bytes, seconds) values (p_id, p_wallet, p_kind, p_ext, p_bytes, p_seconds)
  on conflict (id) do nothing;
  if not found then return json_build_object('ok', false, 'why', 'taken'); end if;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.vid_upload_get(p_id text)
returns json
language sql
stable
set search_path = public
as $$
  select row_to_json(u) from (select * from agi1_vid_uploads where id = p_id) u;
$$;

create or replace function public.vid_upload_set(p_id text, p_status text, p_why text, p_seconds numeric)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  if p_status not in ('ok', 'refused') or (p_seconds is not null and (p_seconds <= 0 or p_seconds > 60)) then return false; end if;
  update agi1_vid_uploads set status = p_status, why = left(p_why, 40), seconds = coalesce(p_seconds, seconds), updated_at = now()
  where id = p_id and status = 'open';
  return found;
end;
$$;

-- ---------- the tidy-up (the clock, every half hour) ----------
-- Uploads older than 2 days, videos kept longer than p_keep_days ('expired': their files go, their row stays so its maker
-- reads why), deleted ones' rows after a week, and videos stuck being made for a day (given back). → what our server
-- deletes the files of: {"uploads": [{id, kind, ext}], "files": [{id, parts}], "stuck": [id]}
create or replace function public.vid_tidy(p_keep_days integer)
returns json
language plpgsql
set search_path = public
as $$
declare
  ups json;
  old json;
  stuck text[];
begin
  with d as (delete from agi1_vid_uploads where created_at < now() - interval '2 days' returning id, kind, ext)
  select coalesce(json_agg(json_build_object('id', id, 'kind', kind, 'ext', ext)), '[]'::json) into ups from d;
  with e as (update agi1_vid_jobs set status = 'expired', updated_at = now()
             where status = 'done' and done_at < now() - make_interval(days => greatest(1, least(p_keep_days, 3650)))
             returning id, parts)
  select coalesce(json_agg(json_build_object('id', id, 'parts', coalesce(parts, 0))), '[]'::json) into old from e;
  delete from agi1_vid_jobs where status = 'deleted' and deleted_at < now() - interval '7 days';
  select coalesce(array_agg(id), '{}') into stuck from agi1_vid_jobs
  where status in ('queued', 'making', 'saving') and created_at < now() - interval '1 day';
  return json_build_object('uploads', ups, 'files', old, 'stuck', stuck);
end;
$$;

-- ---------- the owner's tools (2026-12-01) ----------
-- The numbers: videos made (in the last day, 7 days, 30 days, ever), the credits they took and what the video service charged
-- for them (failed ones are refunded, by both), failed and being made, the wallets that made one this week, the last video
-- the service took, and the last it refused itself (a balance or a key: its own words, for the owner)
create or replace function public.vid_admin_stats()
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'made', jsonb_build_object(
      'day', count(*) filter (where done_at >= now() - interval '1 day'),
      'week', count(*) filter (where done_at >= now() - interval '7 days'),
      'month', count(*) filter (where done_at >= now() - interval '30 days'),
      'all', count(*) filter (where done_at is not null)),
    'seconds', jsonb_build_object(
      'week', coalesce(sum(seconds) filter (where done_at >= now() - interval '7 days'), 0),
      'month', coalesce(sum(seconds) filter (where done_at >= now() - interval '30 days'), 0)),
    'credits', jsonb_build_object(
      'day', coalesce(sum(cost) filter (where done_at >= now() - interval '1 day'), 0),
      'week', coalesce(sum(cost) filter (where done_at >= now() - interval '7 days'), 0),
      'month', coalesce(sum(cost) filter (where done_at >= now() - interval '30 days'), 0)),
    'usd', jsonb_build_object(
      'day', coalesce(sum(usd) filter (where done_at >= now() - interval '1 day'), 0),
      'week', coalesce(sum(usd) filter (where done_at >= now() - interval '7 days'), 0),
      'month', coalesce(sum(usd) filter (where done_at >= now() - interval '30 days'), 0)),
    'failed', jsonb_build_object(
      'day', count(*) filter (where status = 'failed' and updated_at >= now() - interval '1 day'),
      'week', count(*) filter (where status = 'failed' and updated_at >= now() - interval '7 days')),
    'making', count(*) filter (where status in ('queued', 'making', 'saving')),
    'wallets_week', count(distinct wallet_code) filter (where created_at >= now() - interval '7 days'),
    'last_sent', max(sent_at) filter (where task is not null),
    'last_service', (select jsonb_build_object('at', j.updated_at, 'detail', j.detail) from agi1_vid_jobs j
                     where j.status = 'failed' and j.error = 'service' order by j.updated_at desc limit 1))
  from agi1_vid_jobs;
$$;

-- The latest videos, everyone's (newest first, at most 100): never a prompt, a request or a wallet; only the first characters
-- of its wallet's scrambled code (the same wallet, the same letters)
create or replace function public.vid_admin_latest(p_limit integer)
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select id, left(wallet_code, 6) as who, tool, model, res, seconds, cost, usd, status, error, detail, c2pa, draft, created_at, done_at
    from agi1_vid_jobs where status <> 'deleted'
    order by created_at desc limit greatest(1, least(coalesce(p_limit, 40), 100))
  ) x;
$$;

-- ---------- only our server ----------
do $do$
declare
  f text;
begin
  foreach f in array array[
    'vid_start(text, text, text, text, text, text, jsonb, integer, text, text, boolean, text, integer, numeric, jsonb, integer, integer)',
    'vid_get(text)', 'vid_sent(text, text)', 'vid_step(text, text, integer)', 'vid_lease(text, integer)',
    'vid_saving(text, bigint, integer, integer, bigint, text, boolean, boolean)', 'vid_done(text, boolean, boolean, boolean)',
    'vid_fail(text, text, text, boolean)', 'vid_due(integer)', 'vid_mine(text, integer, timestamptz)', 'vid_some(text, text[])',
    'vid_delete(text, text)', 'vid_upload_open(text, text, text, text, integer, numeric, integer)', 'vid_upload_get(text)',
    'vid_upload_set(text, text, text, numeric)', 'vid_tidy(integer)', 'vid_admin_stats()', 'vid_admin_latest(integer)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end
$do$;

-- Tell Supabase's web API to notice the new functions right away.
notify pgrst, 'reload schema';

-- Check: videos_ready = 1 (its 18 functions, each exactly once, both tables, Edit among the tools, and the credits it spends
-- from)
select (case when (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('vid_start', 'vid_get',
    'vid_sent', 'vid_step', 'vid_lease', 'vid_saving', 'vid_done', 'vid_fail', 'vid_due', 'vid_mine', 'vid_some', 'vid_delete',
    'vid_upload_open', 'vid_upload_get', 'vid_upload_set', 'vid_tidy', 'vid_admin_stats', 'vid_admin_latest')) = 18
  and to_regclass('public.agi1_vid_jobs') is not null and to_regclass('public.agi1_vid_uploads') is not null
  and exists (select 1 from pg_constraint where conname = 'agi1_vid_jobs_tool_check' and pg_get_constraintdef(oid) like '%''edit''%')
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'agi1_vid_jobs' and column_name = 'c2pa')
  and (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'vid_saving') = 1
  and exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'inf_spend')
  and exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'inf_refund')
  then 1 else 0 end) as videos_ready;
