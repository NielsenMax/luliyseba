-- The guards below exist to stop a guest rewriting columns they do not own.
-- They were also binding psql and the Supabase SQL editor, where there is no
-- JWT at all: an edit made there reported success and silently reverted.
-- Nobody reaches these tables without a token except the couple fixing data by
-- hand, so a null uid means "not an API caller" and the guard steps aside.
create or replace function public.guard_own_photo_edit() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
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
  return new;
end;
$$;

create or replace function public.guard_own_message_edit() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_host() then return new; end if;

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
