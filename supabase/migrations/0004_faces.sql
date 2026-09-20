-- Fase 3: caras. Los embeddings se calculan en el browser del anfitrión y sólo
-- viajan a Postgres para agruparse.

create extension if not exists vector with schema extensions;

-- Biometrics stay off until the host says otherwise.
alter table public.settings add column faces_enabled boolean not null default false;
alter table public.guests add column faces_opt_out boolean not null default false;
alter table public.photos add column faces_processed boolean not null default false;

create table public.face_clusters (
  id uuid primary key default gen_random_uuid(),
  centroid extensions.vector(128) not null,
  face_count integer not null default 0,
  cover_face_id uuid,
  guest_id uuid references public.guests (id) on delete set null,
  label text check (length(trim(label)) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.faces (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos (id) on delete cascade,
  cluster_id uuid references public.face_clusters (id) on delete set null,
  bbox jsonb not null,
  embedding extensions.vector(128) not null,
  score real not null,
  created_at timestamptz not null default now()
);

create index faces_photo_idx on public.faces (photo_id);
create index faces_cluster_idx on public.faces (cluster_id);
create index face_clusters_guest_idx on public.face_clusters (guest_id) where guest_id is not null;

alter table public.face_clusters
  add constraint face_clusters_cover_fk
  foreign key (cover_face_id) references public.faces (id) on delete set null;

-- Somebody who opts out has their group deleted; its centroid is kept here so
-- re-detecting the same face in somebody else's photo does not rebuild it.
-- Nothing outside the functions below can read this table.
create table public.face_blocklist (
  id uuid primary key default gen_random_uuid(),
  centroid extensions.vector(128) not null,
  created_at timestamptz not null default now()
);

alter table public.faces enable row level security;
alter table public.face_clusters enable row level security;
alter table public.face_blocklist enable row level security;

-- Guests need the box and the group, never the vector: the embedding is the
-- one piece of this schema that is biometric on its own.
revoke all on public.faces from anon, authenticated;
revoke all on public.face_clusters from anon, authenticated;
revoke all on public.face_blocklist from anon, authenticated;

grant select (id, photo_id, cluster_id, bbox, score, created_at) on public.faces to authenticated;
grant select (id, face_count, cover_face_id, guest_id, label, created_at) on public.face_clusters to authenticated;

create policy faces_read on public.faces for select to authenticated using (true);
create policy face_clusters_read on public.face_clusters for select to authenticated using (true);

-- ----------------------------------------------------------------- sweeper --
/*
 * Called once per photo by whoever is running the sweeper. Every face lands in
 * the nearest existing group, or opens a new one. The threshold is tighter than
 * face-api's stock 0.6 on purpose: in a dark salon a false merge leaks somebody
 * else's photos into "mis fotos", while a false split only means two tiles to
 * claim instead of one.
 */
create function public.record_faces(p_photo_id uuid, p_faces jsonb)
returns integer
language plpgsql security definer
set search_path = extensions
as $$
declare
  item jsonb;
  candidate vector(128);
  target uuid;
  nearest real;
  kept integer := 0;
begin
  if not public.is_host() then
    raise exception 'not_allowed';
  end if;

  if not (select s.faces_enabled from public.settings s) then
    return 0;
  end if;

  for item in select * from jsonb_array_elements(p_faces) loop
    candidate := (item ->> 'embedding')::vector(128);

    if exists (select 1 from public.face_blocklist b where b.centroid <-> candidate < 0.55) then
      continue;
    end if;

    select c.id, c.centroid <-> candidate into target, nearest
    from public.face_clusters c
    order by c.centroid <-> candidate
    limit 1;

    if target is null or nearest >= 0.55 then
      insert into public.face_clusters (centroid) values (candidate) returning id into target;
    end if;

    insert into public.faces (photo_id, cluster_id, bbox, embedding, score)
    values (p_photo_id, target, item -> 'bbox', candidate, (item ->> 'score')::real);

    kept := kept + 1;
  end loop;

  update public.face_clusters c
  set centroid = agg.centroid, face_count = agg.n, cover_face_id = agg.cover
  from (
    select f.cluster_id,
           avg(f.embedding) as centroid,
           count(*)::integer as n,
           (array_agg(f.id order by f.score desc))[1] as cover
    from public.faces f
    where f.cluster_id in (
      select distinct inner_face.cluster_id
      from public.faces inner_face
      where inner_face.photo_id = p_photo_id and inner_face.cluster_id is not null
    )
    group by f.cluster_id
  ) agg
  where c.id = agg.cluster_id;

  update public.photos set faces_processed = true where id = p_photo_id;
  return kept;
end;
$$;

-- ---------------------------------------------------------------- personas --
create function public.claim_cluster(p_cluster_id uuid, p_claim boolean)
returns void
language plpgsql security definer
set search_path = extensions
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_allowed'; end if;
  if p_claim and (select g.faces_opt_out from public.guests g where g.id = me) then
    raise exception 'opted_out';
  end if;

  update public.face_clusters
  set guest_id = case when p_claim then me else null end
  where id = p_cluster_id
    and (guest_id is null or guest_id = me or public.is_host());
end;
$$;

create function public.set_faces_opt_out(p_on boolean)
returns void
language plpgsql security definer
set search_path = extensions
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_allowed'; end if;

  update public.guests set faces_opt_out = p_on where id = me;
  if not p_on then return; end if;

  insert into public.face_blocklist (centroid)
  select c.centroid from public.face_clusters c where c.guest_id = me;

  delete from public.faces f
  where f.cluster_id in (select c.id from public.face_clusters c where c.guest_id = me);

  delete from public.face_clusters c where c.guest_id = me;
end;
$$;

/** For when the album closes: the photos stay, the biometrics do not.
 *  Every statement carries a WHERE because Supabase refuses unqualified
 *  DELETEs and UPDATEs, security definer or not. */
create function public.forget_all_faces()
returns void
language plpgsql security definer
set search_path = extensions
as $$
begin
  if not public.is_host() then raise exception 'not_allowed'; end if;
  delete from public.faces where id is not null;
  delete from public.face_clusters where id is not null;
  delete from public.face_blocklist where id is not null;
  update public.photos set faces_processed = false where faces_processed;
end;
$$;

revoke execute on function public.record_faces(uuid, jsonb) from public, anon;
revoke execute on function public.claim_cluster(uuid, boolean) from public, anon;
revoke execute on function public.set_faces_opt_out(boolean) from public, anon;
revoke execute on function public.forget_all_faces() from public, anon;
