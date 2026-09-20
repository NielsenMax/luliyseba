-- Taking your own photo down failed with "new row violates row-level security
-- policy": Postgres checks the SELECT policy against the row an UPDATE leaves
-- behind, and `deleted` fell outside it. The rule the album actually wants is
-- the simpler one — you can always see what you posted — so the read policy
-- says that instead of the takedown being routed around it.
alter policy photos_read on public.photos
  using (
    status = 'visible'
    or guest_id = (select auth.uid())
    or (select public.is_host())
  );

alter policy messages_read on public.messages
  using (
    status = 'visible'
    or guest_id = (select auth.uid())
    or (select public.is_host())
  );
