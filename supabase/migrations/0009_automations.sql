-- Automations: "when a deal enters a stage" or "sits in a stage for N days" -> create a follow-up task.
-- The only action is creating a task; the task shows up on the home page and the tasks list.
alter table public.deals add column stage_changed_at timestamptz not null default now();
update public.deals set stage_changed_at = created_at;

create function public.touch_stage_changed_at() returns trigger language plpgsql as $$
begin
  if new.stage is distinct from old.stage then new.stage_changed_at = now(); end if;
  return new;
end $$;
create trigger deals_stage_changed before update on public.deals
  for each row execute function public.touch_stage_changed_at();

create table public.automations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  trigger text not null check (trigger in ('enter', 'stale')),
  stage text not null check (stage in
    ('lead', 'contacted', 'discovery_call', 'proposal_sent', 'negotiation', 'won', 'lost', 'in_production', 'delivered')),
  days int not null default 0 check (days >= 0 and days <= 365),
  title text not null,
  created_at timestamptz not null default now()
);
create index automations_org_idx on public.automations (organization_id);
alter table public.automations enable row level security;
create policy "members manage own organization rows" on public.automations for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

-- Stops the same automation creating the same task twice for one stay in a stage.
alter table public.tasks add column auto_key text;
alter table public.tasks add constraint tasks_auto_key_unique unique (organization_id, auto_key);
