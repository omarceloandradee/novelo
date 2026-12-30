-- Anonymous Demo sessions may browse shared client data, but must not be able
-- to persist profile or avatar changes through their per-user policies.
create policy "Demo sessions cannot write profiles"
on public.user_profiles
as restrictive
for all
to authenticated
using (not (select private.is_demo_readonly_session()))
with check (not (select private.is_demo_readonly_session()));

-- Existing self-service avatar policies remain unchanged for regular users.
-- This restrictive guard applies only to the private user-avatars bucket and
-- only when the isolated Demo gate and anonymous JWT claim are both active.
create policy "Demo sessions cannot write user avatars"
on storage.objects
as restrictive
for all
to authenticated
using (
  bucket_id <> 'user-avatars'
  or not (select private.is_demo_readonly_session())
)
with check (
  bucket_id <> 'user-avatars'
  or not (select private.is_demo_readonly_session())
);
