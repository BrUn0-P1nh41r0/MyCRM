-- Follow-ups, calls and meetings. Date and time are stored separately (date + optional time)
-- so the calendar never shifts a task to another day through time-zone conversion.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  title text not null,
  kind text not null default 'task' check (kind in ('task', 'call', 'meeting', 'email')),
  due_date date not null,
  due_time time,
  notes text,
  done_at timestamptz,
  contact_id uuid,
  deal_id uuid,
  created_at timestamptz not null default now(),
  foreign key (organization_id, contact_id) references public.contacts (organization_id, id) on delete set null (contact_id),
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete set null (deal_id)
);
create index tasks_org_due_idx on public.tasks (organization_id, due_date);
create index tasks_contact_idx on public.tasks (contact_id);
create index tasks_deal_idx on public.tasks (deal_id);

alter table public.tasks enable row level security;
create policy "members manage own organization rows" on public.tasks for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
