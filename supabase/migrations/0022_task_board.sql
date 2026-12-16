-- Sales tasks get a board like project tasks: status columns, a priority, subtasks and comments.
-- `done_at` stays the source for Home, Calendar and the overdue count; a trigger keeps it and `status` in step,
-- so code that only knows one of the two (the Done button, automations, the previous app version) keeps working.
alter table public.tasks
  add column status text check (status in ('todo', 'in_progress', 'in_review', 'done')),
  add column priority text default 'medium' check (priority in ('low', 'medium', 'high', 'urgent'));
update public.tasks set status = case when done_at is null then 'todo' else 'done' end, priority = coalesce(priority, 'medium');

create function public.tasks_sync_status() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.priority := coalesce(new.priority, 'medium');
    if new.status is null then new.status := case when new.done_at is null then 'todo' else 'done' end;
    elsif new.status = 'done' then new.done_at := coalesce(new.done_at, now());
    else new.done_at := null;
    end if;
  elsif new.status is distinct from old.status then
    new.done_at := case when new.status = 'done' then coalesce(new.done_at, now()) end;
  elsif new.done_at is distinct from old.done_at then
    new.status := case when new.done_at is not null then 'done' else 'todo' end;
  end if;
  return new;
end $$;
create trigger tasks_sync_status before insert or update on public.tasks
  for each row execute function public.tasks_sync_status();

alter table public.tasks add constraint tasks_org_id_unique unique (organization_id, id);

create table public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  task_id uuid not null,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id) references public.tasks (organization_id, id) on delete cascade
);
create index task_subtasks_task_idx on public.task_subtasks (task_id);

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  task_id uuid not null,
  body text not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id) references public.tasks (organization_id, id) on delete cascade
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['task_subtasks', 'task_comments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "members create" on public.%I for insert to authenticated with check (public.is_org_member(organization_id))', t);
  end loop;
end $$;
create policy "members edit" on public.task_subtasks for update to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "members delete" on public.task_subtasks for delete to authenticated using (public.is_org_member(organization_id));
create policy "authors and owners delete" on public.task_comments for delete to authenticated
  using (public.is_org_member(organization_id) and (created_by = (select auth.uid()) or public.can_delete(organization_id)));
