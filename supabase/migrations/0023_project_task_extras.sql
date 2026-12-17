-- Project tasks: a start date, tags, and a history of changes shown with the comments.
alter table public.project_tasks
  add column start_date date,
  add column tags text[] not null default '{}',
  add constraint project_tasks_start_before_due check (start_date is null or due_date is null or start_date <= due_date);

create table public.project_task_activity (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  field text not null,
  value text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id) references public.project_tasks (organization_id, id) on delete cascade
);
create index project_task_activity_task_idx on public.project_task_activity (task_id, created_at);
alter table public.project_task_activity enable row level security;
-- Written only by the trigger below: members can read it, nobody can write or rewrite it.
revoke all on public.project_task_activity from anon, authenticated;
grant select on public.project_task_activity to authenticated, service_role;
create policy "members read" on public.project_task_activity for select to authenticated using (public.is_org_member(organization_id));

create function public.log_project_task_activity() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  f text; before jsonb := to_jsonb(old); after jsonb := to_jsonb(new);
begin
  -- A cascade (an organization being deleted clears assignees first) must not write history for rows about to vanish.
  if not exists (select 1 from public.organizations where id = new.organization_id) then return null; end if;
  foreach f in array array['title', 'status', 'priority', 'start_date', 'due_date', 'assignee_id', 'tags'] loop
    if before -> f is distinct from after -> f then
      insert into public.project_task_activity (organization_id, task_id, field, value)
      values (new.organization_id, new.id, f,
        case when f = 'tags' then nullif(array_to_string(new.tags, ', '), '') else after ->> f end);
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.log_project_task_activity() from public, anon, authenticated;
create trigger project_tasks_activity after update on public.project_tasks
  for each row execute function public.log_project_task_activity();

-- Backups and restores cover the new tables. Columns added after a backup was taken get their default,
-- otherwise the row would arrive with NULL in a NOT NULL column and an older backup could not be restored.
create or replace function public.restore_backup(data jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  org uuid := public.current_org_id();
  t text; n int; done jsonb := '{}';
  tables text[] := array['companies', 'contacts', 'tags', 'contact_tags', 'interactions', 'deals', 'tasks', 'task_subtasks', 'task_comments', 'projects', 'project_tasks', 'project_subtasks', 'project_comments', 'project_task_activity', 'quotes', 'quote_items', 'email_templates', 'automations'];
  defaults jsonb := jsonb_build_object(
    'deals', jsonb_build_object('stage_changed_at', now()),
    'projects', jsonb_build_object('internal', false),
    'project_tasks', jsonb_build_object('position', 0, 'tags', '[]'::jsonb),
    'email_templates', jsonb_build_object('channel', 'email'));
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
      'insert into public.%1$I select * from jsonb_populate_recordset(null::public.%1$I, (select coalesce(jsonb_agg($3 || e || $2), ''[]'') from jsonb_array_elements($1) e))', t)
      using coalesce(data -> t, '[]'), jsonb_build_object('organization_id', org, 'created_by', null, 'assignee_id', null), coalesce(defaults -> t, '{}');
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
