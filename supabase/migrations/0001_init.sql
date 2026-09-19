create extension if not exists "pgcrypto";

-- Claims minted by functions/api/join.ts. `host` unlocks moderation.
create function public.is_host() returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'host')::boolean, false)
$$;

create table public.settings (
  id boolean primary key default true check (id),
  moderation_enabled boolean not null default false,
  screen_paused boolean not null default false,
  screen_pinned_photo_id uuid,
  screen_slide_ms integer not null default 6000,
  screen_show_qr boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (true);

create table public.guests (
  id uuid primary key,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);

create type public.photo_status as enum ('pending', 'visible', 'hidden', 'deleted');
create type public.media_kind as enum ('photo', 'video');

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests (id) on delete cascade,
  web_key text not null unique,
  original_key text unique,
  width integer not null,
  height integer not null,
  bytes integer not null,
  kind public.media_kind not null default 'photo',
  status public.photo_status not null default 'visible',
  caption text check (length(caption) <= 280),
  taken_at timestamptz,
  created_at timestamptz not null default now()
);

create index photos_feed_idx on public.photos (created_at desc) where status = 'visible';
create index photos_guest_idx on public.photos (guest_id);

-- Guests may not choose their own moderation status: it follows the live setting.
create function public.apply_moderation() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  new.status := case
    when (select s.moderation_enabled from public.settings s) then 'pending'::public.photo_status
    else 'visible'::public.photo_status
  end;
  return new;
end;
$$;

create trigger photos_apply_moderation
  before insert on public.photos
  for each row execute function public.apply_moderation();

alter table public.settings enable row level security;
alter table public.guests enable row level security;
alter table public.photos enable row level security;

-- Every policy is scoped to `authenticated`. The publishable key ships in the
-- JS bundle, so an unscoped policy would let anyone read the album without ever
-- entering the code from the table QR.
-- auth.uid() and is_host() are wrapped in a subquery so they run once per
-- statement instead of once per row.

create policy settings_read on public.settings
  for select to authenticated using (true);
create policy settings_write on public.settings
  for update to authenticated
  using ((select public.is_host())) with check ((select public.is_host()));

create policy guests_read on public.guests
  for select to authenticated using (true);
create policy guests_join on public.guests
  for insert to authenticated with check (id = (select auth.uid()));
create policy guests_rename on public.guests
  for update to authenticated
  using (id = (select auth.uid()) and not blocked)
  with check (id = (select auth.uid()));
create policy guests_moderate on public.guests
  for update to authenticated
  using ((select public.is_host())) with check ((select public.is_host()));

create policy photos_read on public.photos
  for select to authenticated
  using (status = 'visible' or (select public.is_host()));
create policy photos_upload on public.photos
  for insert to authenticated
  with check (
    guest_id = (select auth.uid())
    and not exists (
      select 1 from public.guests g
      where g.id = (select auth.uid()) and g.blocked
    )
  );
create policy photos_moderate on public.photos
  for update to authenticated
  using ((select public.is_host())) with check ((select public.is_host()));
create policy photos_purge on public.photos
  for delete to authenticated using ((select public.is_host()));

alter publication supabase_realtime add table public.photos;
alter publication supabase_realtime add table public.settings;
