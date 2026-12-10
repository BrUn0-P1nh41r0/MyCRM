-- Deleting is owner-only for now. Staff (role 'member') can still read, create and edit.
-- To let more roles delete later (for example 'admin'), change this one function.
create function public.can_delete(org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = (select auth.uid()) and m.role in ('owner')
  );
$$;
revoke execute on function public.can_delete(uuid) from public, anon;
grant execute on function public.can_delete(uuid) to authenticated;

-- quote_items and contact_tags stay deletable by members: removing a line or a tag is part of editing
-- (sent quotes are already frozen by 0011).
do $$
declare t text;
begin
  foreach t in array array['companies', 'contacts', 'tags', 'interactions', 'deals', 'tasks', 'quotes', 'email_templates', 'automations'] loop
    execute format('drop policy "members manage own organization rows" on public.%I', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "members create" on public.%I for insert to authenticated with check (public.is_org_member(organization_id))', t);
    execute format('create policy "members edit" on public.%I for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))', t);
    execute format('create policy "owners delete" on public.%I for delete to authenticated using (public.can_delete(organization_id))', t);
  end loop;
end $$;
