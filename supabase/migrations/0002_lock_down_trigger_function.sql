-- apply_moderation is a trigger function, so PostgREST should not expose it as
-- an RPC endpoint. Calling it outside a trigger errors anyway, but leaving it
-- callable trips the security linter and widens the API surface for no reason.
revoke execute on function public.apply_moderation() from public, anon, authenticated;
