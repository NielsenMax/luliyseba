-- Everything here exists because the app was reading whole tables into the
-- phone and deriving its numbers from whatever came back. With two photos that
-- works; with five thousand it quietly lies.

-- ------------------------------------------------------------- corazones ----
-- Counting the rows meant every phone held every like of the night. The count
-- now travels on the photo row it belongs to, which is also the row the feed
-- and the projector already receive over Realtime.
alter table public.photos add column like_count integer not null default 0;

create function public.recount_hearts() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  target uuid := coalesce(new.photo_id, old.photo_id);
begin
  -- Tells the edit guard below that this update is the counter, not a guest
  -- reaching for a column that is not theirs. Transaction-local, and no API
  -- caller can set it.
  perform set_config('app.recounting_hearts', 'on', true);

  update public.photos p
  set like_count = (select count(*) from public.likes l where l.photo_id = target)
  where p.id = target;

  return null;
end;
$$;

create trigger likes_recount after insert or delete on public.likes
  for each row execute function public.recount_hearts();

revoke execute on function public.recount_hearts() from public, anon, authenticated;

create or replace function public.guard_own_photo_edit() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if current_setting('app.recounting_hearts', true) = 'on' then return new; end if;
  if auth.uid() is null or public.is_host() then return new; end if;

  if new.status is distinct from old.status
     and not (old.status = 'visible' and new.status = 'deleted') then
    raise exception 'not_allowed';
  end if;

  new.id := old.id;
  new.guest_id := old.guest_id;
  new.web_key := old.web_key;
  new.original_key := old.original_key;
  new.width := old.width;
  new.height := old.height;
  new.bytes := old.bytes;
  new.kind := old.kind;
  new.taken_at := old.taken_at;
  new.created_at := old.created_at;
  new.moment := old.moment;
  new.faces_processed := old.faces_processed;
  new.like_count := old.like_count;
  return new;
end;
$$;

update public.photos p
set like_count = (select count(*) from public.likes l where l.photo_id = p.id)
where p.like_count is distinct from (select count(*) from public.likes l where l.photo_id = p.id);

create index photos_loved_idx on public.photos (like_count desc) where status = 'visible';

-- Nobody needs the rows themselves broadcast any more; the count rides along
-- with the photo.
alter publication supabase_realtime drop table public.likes;

-- ------------------------------------------------------- fotos donde salgo --
-- Resolving this on the client meant sending every matching photo id back up
-- in a URL, which stops working somewhere around a guest appearing in a few
-- hundred photos.
create function public.photos_with_guest(p_guest_id uuid)
returns setof public.photos
language sql stable
set search_path = ''
as $$
  select p.*
  from public.photos p
  where p.status = 'visible'
    and exists (
      select 1
      from public.faces f
      join public.face_clusters c on c.id = f.cluster_id
      where f.photo_id = p.id and c.guest_id = p_guest_id
    )
  order by p.created_at desc
$$;

-- --------------------------------------------------------------- el podio ---
-- The projector was ranking whoever appeared in the sixty photos it happened
-- to be holding, which is not the same question.
create function public.top_uploaders(p_limit integer default 3)
returns table (display_name text, photos bigint)
language sql stable
set search_path = ''
as $$
  select g.display_name, count(*) as photos
  from public.photos p
  join public.guests g on g.id = p.guest_id
  where p.status = 'visible'
  group by g.display_name
  order by count(*) desc, g.display_name
  limit least(greatest(p_limit, 1), 10)
$$;

-- ------------------------------------------------------ números del admin ---
-- The console was adding up the page of photos it had loaded, so it would have
-- read "500 fotos" and a storage figure frozen at the same point all night.
create function public.album_stats()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_host() then raise exception 'not_allowed'; end if;

  return jsonb_build_object(
    'photos', (select count(*) from public.photos where status <> 'deleted'),
    'guests', (select count(*) from public.guests),
    'messages', (select count(*) from public.messages where status <> 'deleted'),
    'hearts', (select count(*) from public.likes),
    'bytes', (select coalesce(sum(bytes), 0) from public.photos where status <> 'deleted'),
    'recent', (
      select count(*) from public.photos
      where status <> 'deleted' and created_at > now() - interval '10 minutes'
    ),
    'unprocessed', (
      select count(*) from public.photos
      where status = 'visible' and kind = 'photo' and not faces_processed
    ),
    'photos_by_status', (
      select coalesce(jsonb_object_agg(status, total), '{}'::jsonb)
      from (select status, count(*) as total from public.photos group by status) s
    ),
    'messages_by_status', (
      select coalesce(jsonb_object_agg(status, total), '{}'::jsonb)
      from (select status, count(*) as total from public.messages group by status) m
    )
  );
end;
$$;

revoke execute on function public.album_stats() from public, anon;
revoke execute on function public.photos_with_guest(uuid) from public, anon;
revoke execute on function public.top_uploaders(integer) from public, anon;

-- ------------------------------------------------- cuentas por invitado -----
-- The guest list showed how many photos each person had among the page the
-- console happened to be holding, which by midnight is nobody's real number.
create function public.guest_photo_counts()
returns table (guest_id uuid, photos bigint)
language sql stable
set search_path = ''
as $$
  select p.guest_id, count(*)
  from public.photos p
  where p.status <> 'deleted'
  group by p.guest_id
$$;

-- --------------------------------------------- progreso de las consignas ----
create function public.challenge_progress()
returns table (challenge_id uuid, photos bigint, mine bigint)
language sql stable
set search_path = ''
as $$
  select p.challenge_id,
         count(*),
         count(*) filter (where p.guest_id = auth.uid())
  from public.photos p
  where p.status = 'visible' and p.challenge_id is not null
  group by p.challenge_id
$$;

revoke execute on function public.guest_photo_counts() from public, anon;
revoke execute on function public.challenge_progress() from public, anon;
