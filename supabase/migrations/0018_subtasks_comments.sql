-- Subtasks (a checklist on a project task) and comments. Deleting a task takes its subtasks and comments with it.
-- A subtask line is part of editing the task, so staff can remove it (like quote lines). A comment can be removed by its
-- author or the owner. Everything else follows the usual rules: organization members only, owner deletes.
alter table public.project_tasks add unique (organization_id, id);

create table public.project_subtasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  task_id uuid not null,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id) references public.project_tasks (organization_id, id) on delete cascade
);
create index project_subtasks_task_idx on public.project_subtasks (task_id);

create table public.project_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  task_id uuid not null,
  body text not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id) references public.project_tasks (organization_id, id) on delete cascade
);
create index project_comments_task_idx on public.project_comments (task_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['project_subtasks', 'project_comments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "members create" on public.%I for insert to authenticated with check (public.is_org_member(organization_id))', t);
  end loop;
end $$;
create policy "members edit" on public.project_subtasks for update to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "members delete" on public.project_subtasks for delete to authenticated using (public.is_org_member(organization_id));
create policy "authors and owners delete" on public.project_comments for delete to authenticated
  using (public.is_org_member(organization_id) and (created_by = (select auth.uid()) or public.can_delete(organization_id)));

-- Backups and restores cover them too.
create or replace function public.restore_backup(data jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  org uuid := public.current_org_id();
  t text; n int; done jsonb := '{}';
  tables text[] := array['companies', 'contacts', 'tags', 'contact_tags', 'interactions', 'deals', 'tasks', 'projects', 'project_tasks', 'project_subtasks', 'project_comments', 'quotes', 'quote_items', 'email_templates', 'automations'];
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
