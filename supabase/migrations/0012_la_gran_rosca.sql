-- La Gran Rosca: the hunt becomes a race. Eight missions set by the couple, and
-- a place in the order of arrival for everyone who photographs all of them.
-- The first thirty places win; the cut-off lives in event.config.ts.

alter table public.challenges
  add column title text check (length(trim(title)) between 1 and 40);

drop policy challenges_suggest on public.challenges;
create policy challenges_add on public.challenges
  for insert to authenticated
  with check ((select public.is_host()));

update public.challenges set status = 'retired' where status <> 'retired';

-- Staggered so the console lists them in the couple's order. Guests each get
-- their own shuffle of the same eight (src/lib/rosca.ts).
insert into public.challenges (title, prompt, status, created_at) values
  ('La banda', 'Foto con tu gente.', 'active', now() - interval '8 seconds'),
  ('La que manda', 'Foto con la abuela del novio.', 'active', now() - interval '7 seconds'),
  ('El canciller', 'Foto con alguien que vino desde otro país.', 'active', now() - interval '6 seconds'),
  ('El kuka', 'Foto con el papá de la novia.', 'active', now() - interval '5 seconds'),
  ('La logia', 'Foto con una TRG.', 'active', now() - interval '4 seconds'),
  ('El dato de la barra', 'Foto del mejor trago.', 'active', now() - interval '3 seconds'),
  ('Nuevos vínculos', 'Foto con alguien que no conocías antes de esta noche.', 'active', now() - interval '2 seconds'),
  ('El carpetazo', 'Foto de alguno de los novios sin que se dé cuenta.', 'active', now() - interval '1 second');

-- A mission counts as soon as its photo is in, waiting for moderation or not:
-- otherwise the order of arrival would be the order the host got round to
-- approving them.
create or replace function public.challenge_progress()
returns table (challenge_id uuid, photos bigint, mine bigint)
language sql stable
set search_path = ''
as $$
  select p.challenge_id,
         count(*) filter (where p.status = 'visible'),
         count(*) filter (where p.guest_id = (select auth.uid()))
  from public.photos p
  where p.challenge_id is not null
    and (p.status = 'visible'
         or (p.status = 'pending' and p.guest_id = (select auth.uid())))
  group by p.challenge_id
$$;

create table public.rosca_finishers (
  guest_id uuid primary key references public.guests (id) on delete cascade,
  place integer not null unique check (place > 0),
  finished_at timestamptz not null default now(),
  delivered_at timestamptz
);

alter table public.rosca_finishers enable row level security;

create policy rosca_finishers_read on public.rosca_finishers
  for select to authenticated
  using (guest_id = (select auth.uid()) or (select public.is_host()));
create policy rosca_finishers_deliver on public.rosca_finishers
  for update to authenticated
  using ((select public.is_host())) with check ((select public.is_host()));

-- Places are handed out by finish_rosca alone; the console may only mark one
-- as delivered.
revoke insert, update, delete on public.rosca_finishers from anon, authenticated;
grant update (delivered_at) on public.rosca_finishers to authenticated;

create function public.rosca_is_complete(p_guest_id uuid) returns boolean
language sql stable
set search_path = ''
as $$
  select exists (select 1 from public.challenges c where c.status = 'active')
     and not exists (
       select 1
       from public.challenges c
       where c.status = 'active'
         and not exists (
           select 1
           from public.photos p
           where p.challenge_id = c.id
             and p.guest_id = p_guest_id
             and p.status in ('visible', 'pending')
         )
     )
$$;

create function public.finish_rosca(p_guest_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.rosca_finishers f where f.guest_id = p_guest_id)
     or not public.rosca_is_complete(p_guest_id) then
    return;
  end if;

  -- Held until commit, so the next finisher's insert reads a maximum that
  -- already includes this one: two phones landing their last photo in the same
  -- instant get consecutive places, never the same one.
  perform pg_advisory_xact_lock(hashtext('public.rosca_finishers'));

  insert into public.rosca_finishers (guest_id, place)
  select p_guest_id, coalesce(max(f.place), 0) + 1
  from public.rosca_finishers f
  on conflict (guest_id) do nothing;
end;
$$;

create function public.finish_rosca_after_photo() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform public.finish_rosca(new.guest_id);
  return null;
end;
$$;

create trigger photos_finish_rosca
  after insert or update of challenge_id on public.photos
  for each row when (new.challenge_id is not null)
  execute function public.finish_rosca_after_photo();

-- The trigger above catches the photo that completes the set. This catches the
-- cases where nothing is inserted: a mission retired mid-game, leaving a guest
-- who already holds every remaining one.
create function public.claim_rosca_place()
returns table (place integer, finished_at timestamptz)
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;

  perform public.finish_rosca(auth.uid());

  return query
    select f.place, f.finished_at
    from public.rosca_finishers f
    where f.guest_id = auth.uid();
end;
$$;

create function public.rosca_places_taken() returns integer
language sql stable security definer
set search_path = ''
as $$
  select count(*)::integer from public.rosca_finishers
$$;

revoke execute on function public.rosca_is_complete(uuid) from public, anon, authenticated;
revoke execute on function public.finish_rosca(uuid) from public, anon, authenticated;
revoke execute on function public.finish_rosca_after_photo() from public, anon, authenticated;
revoke execute on function public.claim_rosca_place() from public, anon;
revoke execute on function public.rosca_places_taken() from public, anon;

alter publication supabase_realtime add table public.rosca_finishers;
