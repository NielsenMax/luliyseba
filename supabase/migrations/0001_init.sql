create extension if not exists "pgcrypto";

-- Claims minted by functions/api/join.ts. `host` unlocks moderation.
create function public.is_host() returns boolean
language sql stable as $$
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
language plpgsql security definer set search_path = public as $$
begin
  new.status := case
    when (select moderation_enabled from public.settings) then 'pending'::public.photo_status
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

create policy settings_read on public.settings
  for select using (true);
create policy settings_write on public.settings
  for update using (public.is_host()) with check (public.is_host());

create policy guests_read on public.guests
  for select using (true);
create policy guests_join on public.guests
  for insert with check (id = auth.uid());
create policy guests_rename on public.guests
  for update using (id = auth.uid() and not blocked) with check (id = auth.uid());
create policy guests_moderate on public.guests
  for update using (public.is_host()) with check (public.is_host());

create policy photos_read on public.photos
  for select using (status = 'visible' or public.is_host());
create policy photos_upload on public.photos
  for insert with check (
    guest_id = auth.uid()
    and not exists (select 1 from public.guests g where g.id = auth.uid() and g.blocked)
  );
create policy photos_moderate on public.photos
  for update using (public.is_host()) with check (public.is_host());
create policy photos_purge on public.photos
  for delete using (public.is_host());

alter publication supabase_realtime add table public.photos;
alter publication supabase_realtime add table public.settings;
