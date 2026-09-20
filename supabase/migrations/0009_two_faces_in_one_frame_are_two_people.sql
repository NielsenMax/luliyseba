-- A group photo of four people put two of them in the same group: at 0.55 two
-- strangers in the same dim room can land closer than the same person across
-- two photos. Whatever the distance says, two faces in one frame are two
-- people, so a group that already holds a face from this photo is out of the
-- running for the rest of it.
create or replace function public.record_faces(p_photo_id uuid, p_faces jsonb)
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

  if exists (select 1 from public.photos p where p.id = p_photo_id and p.faces_processed) then
    return 0;
  end if;

  for item in select * from jsonb_array_elements(p_faces) loop
    candidate := (item ->> 'embedding')::vector(128);

    if exists (select 1 from public.face_blocklist b where b.centroid <-> candidate < 0.55) then
      continue;
    end if;

    select c.id, c.centroid <-> candidate into target, nearest
    from public.face_clusters c
    where not exists (
      select 1 from public.faces taken
      where taken.cluster_id = c.id and taken.photo_id = p_photo_id
    )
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
