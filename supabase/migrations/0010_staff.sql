-- Staff accounts: the owner creates users from the app (server side, service-role key), and the server then moves
-- the new user into the owner's organization as 'member'. This lets the owner see who is in the organization.
create function public.is_org_owner(org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;
revoke execute on function public.is_org_owner(uuid) from public, anon;
grant execute on function public.is_org_owner(uuid) to authenticated;

create policy "owners read all memberships of their organization" on public.memberships
  for select to authenticated using (public.is_org_owner(organization_id));

-- This project does not auto-grant table access to API roles; the staff actions use the service role for exactly these.
grant select, insert on public.memberships to service_role;
grant select, delete on public.organizations to service_role;
