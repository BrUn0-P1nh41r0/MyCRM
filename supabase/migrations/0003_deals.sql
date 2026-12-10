-- Sales pipeline: one row per deal. Value = one-off build price + optional monthly hosting/maintenance, in EUR.

-- shortcut: stages are a fixed list in a check constraint; move them to a per-organization table when they must be editable.
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  title text not null,
  contact_id uuid,
  company_id uuid,
  stage text not null default 'lead' check (stage in
    ('lead', 'contacted', 'discovery_call', 'proposal_sent', 'negotiation', 'won', 'lost', 'in_production', 'delivered')),
  value_once numeric(12, 2) not null default 0 check (value_once >= 0),
  value_monthly numeric(12, 2) not null default 0 check (value_monthly >= 0),
  expected_close date,
  lost_reason text,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, contact_id) references public.contacts (organization_id, id) on delete set null (contact_id),
  foreign key (organization_id, company_id) references public.companies (organization_id, id) on delete set null (company_id),
  check (stage <> 'lost' or nullif(trim(lost_reason), '') is not null)
);
create index deals_org_stage_idx on public.deals (organization_id, stage);
create index deals_contact_idx on public.deals (contact_id);
create index deals_company_idx on public.deals (company_id);

alter table public.deals enable row level security;
create policy "members manage own organization rows" on public.deals for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
