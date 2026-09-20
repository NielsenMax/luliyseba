-- Fase 2: likes, libro de firmas, consignas y momentos.

-- Messages carry the same four states as photos, so the host moderates both
-- with one vocabulary.
alter type public.photo_status rename to content_status;

-- ---------------------------------------------------------------- momentos --
-- The host declares the moment from the console. A clock would be wrong by
-- forty minutes before the ceremony even starts.
alter table public.settings add column current_moment text;
alter table public.photos add column moment text;

-- ----------------------------------------------------------------- likes ----
create table public.likes (
  photo_id uuid not null references public.photos (id) on delete cascade,
  guest_id uuid not null references public.guests (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, guest_id)
);

create index likes_guest_idx on public.likes (guest_id);

-- ------------------------------------------------------------- consignas ----
create type public.challenge_status as enum ('suggested', 'active', 'retired');

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  prompt text not null check (length(trim(prompt)) between 3 and 120),
  status public.challenge_status not null default 'suggested',
  suggested_by uuid references public.guests (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.photos add column challenge_id uuid references public.challenges (id) on delete set null;
create index photos_challenge_idx on public.photos (challenge_id) where challenge_id is not null;

insert into public.challenges (prompt, status) values
  ('Una foto con los novios', 'active'),
  ('Tu mesa entera, que no falte nadie', 'active'),
  ('Alguien llorando de la emoción', 'active'),
  ('El mejor paso de baile de la noche', 'active'),
  ('Los zapatos, después de las dos', 'active'),
  ('Un brindis en primer plano', 'active'),
  ('Alguien que no veías hace años', 'active'),
  ('La generación más grande, en la pista', 'active'),
  ('Un detalle de la mesa que te guste', 'active'),
  ('Una selfie con alguien que recién conocés', 'active'),
  ('El momento más ridículo que veas', 'active'),
  ('Alguien robándose una empanada', 'active'),
  ('La barra en plena acción', 'active'),
  ('Los novios sin que se den cuenta', 'active');

-- ----------------------------------------------------------- libro de firmas --
create type public.message_kind as enum ('text', 'audio', 'video');

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests (id) on delete cascade,
  kind public.message_kind not null,
  body text check (length(trim(body)) between 1 and 600),
  media_key text unique,
  duration_ms integer check (duration_ms > 0),
  status public.content_status not null default 'visible',
  created_at timestamptz not null default now(),
  constraint messages_shape check (
    case kind
      when 'text' then body is not null and media_key is null
      else media_key is not null
    end
  )
);

create index messages_feed_idx on public.messages (created_at desc) where status = 'visible';

-- ---------------------------------------------------------------- triggers --
-- Guests choose neither their moderation status nor the moment they are in:
-- both follow whatever the host has set on the console.
create function public.stamp_photo() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  live public.settings;
begin
  select * into live from public.settings;
  new.status := case when live.moderation_enabled then 'pending' else 'visible' end;
  new.moment := live.current_moment;
  return new;
end;
$$;

create function public.stamp_message() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  new.status := case
    when (select s.moderation_enabled from public.settings s) then 'pending'
    else 'visible'
  end;
  return new;
end;
$$;

drop trigger photos_apply_moderation on public.photos;
drop function public.apply_moderation();

create trigger photos_stamp before insert on public.photos
  for each row execute function public.stamp_photo();
create trigger messages_stamp before insert on public.messages
  for each row execute function public.stamp_message();

-- A guest owns their caption, the consigna they tagged, and the decision to
-- take their own photo down. Putting a hidden photo back on the screen, and
-- every other column, stays with the host.
create function public.guard_own_photo_edit() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_host() then return new; end if;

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
  return new;
end;
$$;

create function public.guard_own_message_edit() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_host() then return new; end if;

  if new.status is distinct from old.status
     and not (old.status = 'visible' and new.status = 'deleted') then
    raise exception 'not_allowed';
  end if;

  new.id := old.id;
  new.guest_id := old.guest_id;
  new.kind := old.kind;
  new.body := old.body;
  new.media_key := old.media_key;
  new.duration_ms := old.duration_ms;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger photos_guard_own_edit before update on public.photos
  for each row execute function public.guard_own_photo_edit();
create trigger messages_guard_own_edit before update on public.messages
  for each row execute function public.guard_own_message_edit();

revoke execute on function public.stamp_photo() from public, anon, authenticated;
revoke execute on function public.stamp_message() from public, anon, authenticated;
revoke execute on function public.guard_own_photo_edit() from public, anon, authenticated;
revoke execute on function public.guard_own_message_edit() from public, anon, authenticated;

-- --------------------------------------------------------------------- RLS --
alter table public.likes enable row level security;
alter table public.challenges enable row level security;
alter table public.messages enable row level security;

create policy likes_read on public.likes
  for select to authenticated using (true);
create policy likes_give on public.likes
  for insert to authenticated
  with check (
    guest_id = (select auth.uid())
    and not exists (select 1 from public.guests g where g.id = (select auth.uid()) and g.blocked)
  );
create policy likes_take_back on public.likes
  for delete to authenticated
  using (guest_id = (select auth.uid()) or (select public.is_host()));

create policy challenges_read on public.challenges
  for select to authenticated using (true);
-- A guest may propose one, never publish it: only the host moves a suggestion
-- onto the list everybody plays.
create policy challenges_suggest on public.challenges
  for insert to authenticated
  with check (
    suggested_by = (select auth.uid())
    and (status = 'suggested' or (select public.is_host()))
    and not exists (select 1 from public.guests g where g.id = (select auth.uid()) and g.blocked)
  );
create policy challenges_curate on public.challenges
  for update to authenticated
  using ((select public.is_host())) with check ((select public.is_host()));
create policy challenges_remove on public.challenges
  for delete to authenticated using ((select public.is_host()));

create policy messages_read on public.messages
  for select to authenticated
  using (status = 'visible' or (select public.is_host()));
create policy messages_write on public.messages
  for insert to authenticated
  with check (
    guest_id = (select auth.uid())
    and not exists (select 1 from public.guests g where g.id = (select auth.uid()) and g.blocked)
  );
create policy messages_own_edit on public.messages
  for update to authenticated
  using (guest_id = (select auth.uid())) with check (guest_id = (select auth.uid()));
create policy messages_moderate on public.messages
  for update to authenticated
  using ((select public.is_host())) with check ((select public.is_host()));
create policy messages_purge on public.messages
  for delete to authenticated using ((select public.is_host()));

create policy photos_own_edit on public.photos
  for update to authenticated
  using (guest_id = (select auth.uid())) with check (guest_id = (select auth.uid()));

alter publication supabase_realtime add table public.likes;
alter publication supabase_realtime add table public.challenges;
alter publication supabase_realtime add table public.messages;
