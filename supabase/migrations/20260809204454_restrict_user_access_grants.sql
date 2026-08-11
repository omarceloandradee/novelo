revoke all privileges on table public.user_access from authenticated;
revoke all privileges on table public.user_access from anon;
revoke all privileges on table public.user_access from public;

grant select on table public.user_access to authenticated;
