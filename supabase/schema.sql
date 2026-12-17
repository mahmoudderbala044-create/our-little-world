-- ============================================================
--  Our Little World ❤️  —  Supabase database schema
--  Run this whole file once in: Supabase → SQL Editor → New query → Run
--  Safe to run again (it drops and recreates the app objects only).
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- clean re-run ----------
drop table if exists public.items      cascade;
drop table if exists public.answers    cascade;
drop table if exists public.room_state cascade;
drop table if exists public.members    cascade;
drop table if exists public.rooms      cascade;

-- ---------- tables ----------
create table public.rooms (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  created_at  timestamptz not null default now(),
  settings    jsonb not null default '{}'::jsonb
);

-- one row per seat; the primary key makes sure a room has at most
-- one Mahmoud and one Maryoma (so never more than two people)
create table public.members (
  room_id        uuid not null references public.rooms(id) on delete cascade,
  player         text not null check (player in ('mahmoud','maryoma')),
  user_id        uuid not null references auth.users(id) on delete cascade,
  seat_key_hash  text not null,
  joined_at      timestamptz not null default now(),
  last_seen      timestamptz not null default now(),
  primary key (room_id, player),
  unique (room_id, user_id)
);

-- the live, shared game state (which game, which question, which step)
create table public.room_state (
  room_id     uuid primary key references public.rooms(id) on delete cascade,
  state       jsonb not null default '{}'::jsonb,
  version     integer not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

-- private answers: each player only sees the other's answer
-- after BOTH have submitted for the same round (simultaneous reveal)
create table public.answers (
  room_id     uuid not null references public.rooms(id) on delete cascade,
  round_id    text not null check (char_length(round_id) <= 120),
  player      text not null check (player in ('mahmoud','maryoma')),
  user_id     uuid not null default auth.uid(),
  content     jsonb not null check (pg_column_size(content) < 20000),
  created_at  timestamptz not null default now(),
  primary key (room_id, round_id, player)
);

-- everything else the couple saves together: journal, love notes,
-- timeline, dreams, favourites, follow-up messages, history, daily
create table public.items (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references public.rooms(id) on delete cascade,
  kind        text not null check (kind in
                ('journal','note','timeline','dream','fav','moment','msg','round','daily','mood')),
  author      text not null check (author in ('mahmoud','maryoma')),
  ref         text check (char_length(ref) <= 160),
  data        jsonb not null default '{}'::jsonb check (pg_column_size(data) < 20000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index items_room_kind_idx on public.items (room_id, kind, created_at desc);

-- ---------- helper functions (run with owner rights, read-only) ----------
create or replace function public.my_player(p_room uuid)
returns text language sql stable security definer set search_path = public as $$
  select player from public.members where room_id = p_room and user_id = auth.uid()
$$;

create or replace function public.is_member(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where room_id = p_room and user_id = auth.uid())
$$;

create or replace function public.round_count(p_room uuid, p_round text)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.answers where room_id = p_room and round_id = p_round
$$;

-- ---------- row level security ----------
alter table public.rooms      enable row level security;
alter table public.members    enable row level security;
alter table public.room_state enable row level security;
alter table public.answers    enable row level security;
alter table public.items      enable row level security;

create policy rooms_read   on public.rooms   for select to authenticated using (public.is_member(id));
create policy members_read on public.members for select to authenticated using (public.is_member(room_id));

create policy state_read   on public.room_state for select to authenticated using (public.is_member(room_id));

create policy answers_read on public.answers for select to authenticated
  using (public.is_member(room_id)
         and (user_id = auth.uid() or public.round_count(room_id, round_id) >= 2));
create policy answers_insert on public.answers for insert to authenticated
  with check (user_id = auth.uid() and player = public.my_player(room_id));
create policy answers_update on public.answers for update to authenticated
  using (user_id = auth.uid() and public.round_count(room_id, round_id) < 2)
  with check (user_id = auth.uid() and player = public.my_player(room_id));

create policy items_read   on public.items for select to authenticated using (public.is_member(room_id));
create policy items_insert on public.items for insert to authenticated
  with check (author = public.my_player(room_id));
create policy items_update on public.items for update to authenticated
  using (author = public.my_player(room_id)) with check (author = public.my_player(room_id));
create policy items_delete on public.items for delete to authenticated
  using (author = public.my_player(room_id));
-- the shared dreams list can be ticked off by either of the two
create policy items_update_dreams on public.items for update to authenticated
  using (kind = 'dream' and public.is_member(room_id))
  with check (kind = 'dream' and public.is_member(room_id));

-- members, rooms and room_state are only changed through the functions below
revoke insert, update, delete on public.rooms, public.members, public.room_state from anon, authenticated;
revoke all on public.answers, public.items from anon;
grant select on public.rooms, public.members, public.room_state to authenticated;
grant select, insert, update on public.answers to authenticated;
grant select, insert, update, delete on public.items to authenticated;

-- ---------- room functions ----------
create or replace function public._new_code() returns text language plpgsql as $$
declare alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text := ''; i int;
begin
  for i in 1..8 loop
    c := c || substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
  end loop;
  return c;
end $$;

create or replace function public.create_room(p_player text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_room uuid; v_code text; v_key text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_player not in ('mahmoud','maryoma') then raise exception 'bad_player'; end if;
  loop
    v_code := public._new_code();
    exit when not exists (select 1 from public.rooms where code = v_code);
  end loop;
  v_key := encode(gen_random_bytes(24), 'hex');
  insert into public.rooms (code) values (v_code) returning id into v_room;
  insert into public.members (room_id, player, user_id, seat_key_hash)
       values (v_room, p_player, auth.uid(), encode(digest(v_key, 'sha256'), 'hex'));
  insert into public.room_state (room_id, state, updated_by)
       values (v_room, jsonb_build_object('screen','lobby'), p_player);
  return json_build_object('room_id', v_room, 'code', v_code, 'player', p_player, 'seat_key', v_key);
end $$;

create or replace function public.join_room(p_code text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_room uuid; v_mine text; v_free text; v_key text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into v_room from public.rooms where code = upper(trim(p_code));
  if v_room is null then raise exception 'room_not_found'; end if;
  select player into v_mine from public.members where room_id = v_room and user_id = auth.uid();
  if v_mine is not null then
    return json_build_object('room_id', v_room, 'code', upper(trim(p_code)), 'player', v_mine, 'seat_key', null);
  end if;
  select p into v_free from unnest(array['mahmoud','maryoma']) p
   where not exists (select 1 from public.members m where m.room_id = v_room and m.player = p) limit 1;
  if v_free is null then raise exception 'room_full'; end if;
  v_key := encode(gen_random_bytes(24), 'hex');
  insert into public.members (room_id, player, user_id, seat_key_hash)
       values (v_room, v_free, auth.uid(), encode(digest(v_key, 'sha256'), 'hex'));
  return json_build_object('room_id', v_room, 'code', upper(trim(p_code)), 'player', v_free, 'seat_key', v_key);
end $$;

-- move your seat to a new phone / browser with your private seat key
create or replace function public.reclaim_seat(p_code text, p_player text, p_seat_key text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_room uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into v_room from public.rooms where code = upper(trim(p_code));
  if v_room is null then raise exception 'room_not_found'; end if;
  if not exists (select 1 from public.members where room_id = v_room and player = p_player
                   and seat_key_hash = encode(digest(p_seat_key, 'sha256'), 'hex')) then
    raise exception 'bad_seat_key';
  end if;
  delete from public.members where room_id = v_room and user_id = auth.uid() and player <> p_player;
  update public.members set user_id = auth.uid(), last_seen = now()
   where room_id = v_room and player = p_player;
  update public.answers set user_id = auth.uid() where room_id = v_room and player = p_player;
  return json_build_object('room_id', v_room, 'code', upper(trim(p_code)), 'player', p_player, 'seat_key', p_seat_key);
end $$;

create or replace function public.touch(p_room uuid)
returns void language sql security definer set search_path = public as $$
  update public.members set last_seen = now() where room_id = p_room and user_id = auth.uid()
$$;

-- optimistic shared-state update: only succeeds if nobody changed it meanwhile
create or replace function public.set_state(p_room uuid, p_expected int, p_state jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare v_me text; r public.room_state;
begin
  v_me := public.my_player(p_room);
  if v_me is null then raise exception 'not_member'; end if;
  if pg_column_size(p_state) > 60000 then raise exception 'state_too_big'; end if;
  update public.room_state set state = p_state, version = version + 1, updated_at = now(), updated_by = v_me
   where room_id = p_room and version = p_expected returning * into r;
  if not found then
    select * into r from public.room_state where room_id = p_room;
    return json_build_object('ok', false, 'version', r.version, 'state', r.state, 'updated_by', r.updated_by);
  end if;
  return json_build_object('ok', true, 'version', r.version, 'state', r.state, 'updated_by', r.updated_by);
end $$;

-- who has answered a round (names only, never the content)
create or replace function public.round_status(p_room uuid, p_rounds text[])
returns table (round_id text, player text) language sql stable security definer set search_path = public as $$
  select a.round_id, a.player from public.answers a
   where public.is_member(p_room) and a.room_id = p_room and a.round_id = any(p_rounds)
$$;

-- the person an item is ABOUT / addressed TO can approve it (journal consent)
-- or mark it opened (love notes)
create or replace function public.subject_action(p_id uuid, p_action text)
returns json language plpgsql security definer set search_path = public as $$
declare it public.items; v_me text;
begin
  select * into it from public.items where id = p_id;
  if not found then raise exception 'not_found'; end if;
  v_me := public.my_player(it.room_id);
  if v_me is null then raise exception 'not_member'; end if;
  if coalesce(it.data->>'about', it.data->>'to') is distinct from v_me then raise exception 'not_subject'; end if;
  if p_action = 'approve' then
    update public.items set data = data || '{"status":"approved"}', updated_at = now() where id = p_id returning * into it;
  elsif p_action = 'reject' then
    update public.items set data = data || '{"status":"rejected"}', updated_at = now() where id = p_id returning * into it;
  elsif p_action = 'open' then
    update public.items set data = data || jsonb_build_object('opened_at', now()), updated_at = now()
     where id = p_id returning * into it;
  else raise exception 'bad_action'; end if;
  return row_to_json(it);
end $$;

-- wipe everything (Settings → delete our world)
create or replace function public.delete_room(p_room uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member(p_room) then raise exception 'not_member'; end if;
  delete from public.rooms where id = p_room;
end $$;

revoke all on function public._new_code() from public, anon, authenticated;
revoke all on function public.create_room(text), public.join_room(text), public.reclaim_seat(text,text,text),
  public.touch(uuid), public.set_state(uuid,int,jsonb), public.round_status(uuid,text[]),
  public.subject_action(uuid,text), public.delete_room(uuid),
  public.my_player(uuid), public.is_member(uuid), public.round_count(uuid,text) from public, anon;
grant execute on function public.create_room(text), public.join_room(text), public.reclaim_seat(text,text,text),
  public.touch(uuid), public.set_state(uuid,int,jsonb), public.round_status(uuid,text[]),
  public.subject_action(uuid,text), public.delete_room(uuid),
  public.my_player(uuid), public.is_member(uuid), public.round_count(uuid,text) to authenticated;

-- ---------- realtime ----------
alter table public.answers replica identity full;
alter table public.items   replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.room_state; exception when others then null; end;
  begin alter publication supabase_realtime add table public.answers;    exception when others then null; end;
  begin alter publication supabase_realtime add table public.items;      exception when others then null; end;
  begin alter publication supabase_realtime add table public.members;    exception when others then null; end;
end $$;
