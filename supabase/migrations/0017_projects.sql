-- Projects and their tasks (a ClickUp-style board for developing the websites). Separate from `tasks`, which stay the
-- sales follow-ups (calls, meetings, emails). A project may point at a company and/or a deal. Staff can create and edit,
-- only the owner deletes (same rule as everything else). A task can be assigned to a member of the same organization.
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  company_id uuid,
  deal_id uuid,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, company_id) references public.companies (organization_id, id) on delete set null (company_id),
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete set null (deal_id)
);

create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  project_id uuid not null,
  title text not null,
  description text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_date date,
  assignee_id uuid,
  created_at timestamptz not null default now(),
  foreign key (organization_id, project_id) references public.projects (organization_id, id) on delete cascade,
  foreign key (organization_id, assignee_id) references public.memberships (organization_id, user_id) on delete set null (assignee_id)
);
create index projects_company_idx on public.projects (company_id);
create index projects_deal_idx on public.projects (deal_id);
create index project_tasks_project_idx on public.project_tasks (project_id, status);
create index project_tasks_assignee_idx on public.project_tasks (assignee_id);

do $$
declare t text;
begin
  foreach t in array array['projects', 'project_tasks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "members create" on public.%I for insert to authenticated with check (public.is_org_member(organization_id))', t);
    execute format('create policy "members edit" on public.%I for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))', t);
    execute format('create policy "owners delete" on public.%I for delete to authenticated using (public.can_delete(organization_id))', t);
  end loop;
end $$;

-- Backups and restores cover the two new tables too (assignees are cleared on restore: the old users do not exist there).
create or replace function public.restore_backup(data jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  org uuid := public.current_org_id();
  t text; n int; done jsonb := '{}';
  tables text[] := array['companies', 'contacts', 'tags', 'contact_tags', 'interactions', 'deals', 'tasks', 'projects', 'project_tasks', 'quotes', 'quote_items', 'email_templates', 'automations'];
begin
  if org is null or not public.can_delete(org) then raise exception 'not_owner'; end if;
  foreach t in array tables loop
    execute format('select count(*) from public.%I where organization_id = $1', t) into n using org;
    if n > 0 then raise exception 'not_empty'; end if;
    if jsonb_typeof(coalesce(data -> t, '[]')) <> 'array' then raise exception 'bad_file'; end if;
  end loop;

  alter table public.quotes disable trigger quotes_assign_number;
  alter table public.quote_items disable trigger quote_items_guard_sent;
  foreach t in array tables loop
    execute format(
      'insert into public.%1$I select * from jsonb_populate_recordset(null::public.%1$I, (select coalesce(jsonb_agg(e || $2), ''[]'') from jsonb_array_elements($1) e))', t)
      using coalesce(data -> t, '[]'), jsonb_build_object('organization_id', org, 'created_by', null, 'assignee_id', null);
    get diagnostics n = row_count;
    done := done || jsonb_build_object(t, n);
  end loop;
  alter table public.quotes enable trigger quotes_assign_number;
  alter table public.quote_items enable trigger quote_items_guard_sent;

  insert into public.quote_counters (organization_id, year, last_number)
    select org, split_part(number, '/', 1)::int, max(split_part(number, '/', 2)::int) from public.quotes where organization_id = org group by 2
    on conflict (organization_id, year) do update set last_number = greatest(public.quote_counters.last_number, excluded.last_number);

  -- Company details (name, NIF, IBAN, ...) come back too.
  update public.organizations o set name = coalesce(s.name, o.name), legal_name = s.legal_name, nif = s.nif, address = s.address,
    email = s.email, phone = s.phone, website = s.website, iban = s.iban
  from jsonb_populate_recordset(null::public.organizations, coalesce(data -> 'organizations', '[]')) s
  where o.id = org and s.id = (data -> 'organizations' -> 0 ->> 'id')::uuid;
  return done;
end $$;
revoke execute on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;
