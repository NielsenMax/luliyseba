-- The blocklist held a face vector and nothing else, which made opting back in
-- impossible: no row could be identified as yours. A cluster already stores a
-- centroid next to a guest_id, so stamping the owner here exposes nothing new.
alter table public.face_blocklist
  add column guest_id uuid references public.guests (id) on delete cascade;

create index face_blocklist_guest_idx on public.face_blocklist (guest_id);

-- A photo the sweeper could not read used to be filed as processed with zero
-- faces, which is indistinguishable from a photo of a cake and never retried.
alter table public.photos
  add column faces_attempts smallint not null default 0;

create or replace function public.set_faces_opt_out(p_on boolean)
returns void
language plpgsql security definer
set search_path = extensions
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_allowed'; end if;

  update public.guests set faces_opt_out = p_on where id = me;

  if not p_on then
    delete from public.face_blocklist b where b.guest_id = me;
    return;
  end if;

  insert into public.face_blocklist (centroid, guest_id)
  select c.centroid, me from public.face_clusters c where c.guest_id = me;

  delete from public.faces f
  where f.cluster_id in (select c.id from public.face_clusters c where c.guest_id = me);

  delete from public.face_clusters c where c.guest_id = me;
end;
$$;

create function public.note_face_failure(p_photo_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_host() then raise exception 'not_allowed'; end if;
  update public.photos set faces_attempts = faces_attempts + 1 where id = p_photo_id;
end;
$$;

revoke all on function public.note_face_failure(uuid) from public, anon, authenticated;
grant execute on function public.note_face_failure(uuid) to authenticated;

-- Both guards rebuild the row a guest is allowed to change; a counter the
-- sweeper owns has to survive that rebuild the same way faces_processed does.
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
  new.faces_attempts := old.faces_attempts;
  new.like_count := old.like_count;
  return new;
end;
$$;

-- A photo that failed three reads is not pending any more; it is given up on,
-- and a console that keeps counting it reports a backlog that never clears.
create or replace function public.album_stats()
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
      where status = 'visible' and kind = 'photo'
        and not faces_processed and faces_attempts < 3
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
