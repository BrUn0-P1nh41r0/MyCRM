-- 1. Changes made through the API show who made them. The API runs with the service key, so there is no login to read
--    the author from: it now writes the token's user in `api_editor` with every change, and the history uses it.
-- 2. Deleting is owner-only: staff can no longer remove a subtask (they still add, tick and edit them).
alter table public.project_tasks add column api_editor uuid;  -- no foreign key: a backup restore must not fail on it

create or replace function public.log_project_task_activity() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  f text; before jsonb := to_jsonb(old); after jsonb := to_jsonb(new);
  -- A user who has since been deleted is no author, rather than an error.
  author uuid := coalesce(auth.uid(), (select id from auth.users where id = new.api_editor));
begin
  -- A cascade (an organization being deleted clears assignees first) must not write history for rows about to vanish.
  if not exists (select 1 from public.organizations where id = new.organization_id) then return null; end if;
  foreach f in array array['title', 'status', 'priority', 'start_date', 'due_date', 'assignee_id', 'tags'] loop
    if before -> f is distinct from after -> f then
      insert into public.project_task_activity (organization_id, task_id, field, value, created_by)
      values (new.organization_id, new.id, f,
        case when f = 'tags' then nullif(array_to_string(new.tags, ', '), '') else after ->> f end, author);
    end if;
  end loop;
  return null;
end $$;

drop policy "members delete" on public.project_subtasks;
create policy "owners delete" on public.project_subtasks for delete to authenticated using (public.can_delete(organization_id));
drop policy "members delete" on public.task_subtasks;
create policy "owners delete" on public.task_subtasks for delete to authenticated using (public.can_delete(organization_id));
