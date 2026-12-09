-- Contacts & companies. Every row belongs to an organization; RLS checks membership.

-- shortcut: returns the user's first organization, which breaks if one user belongs to several; replace with an "active organization" setting when multi-org is needed.
create function public.current_org_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select m.organization_id from public.memberships m
  where m.user_id = (select auth.uid())
  order by m.created_at limit 1;
$$;
revoke execute on function public.current_org_id() from public, anon;
grant execute on function public.current_org_id() to authenticated;

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  name text not null,
  nif text check (nif ~ '^[0-9]{9}$'),
  email text,
  phone text,
  website text,
  address text,
  country text not null default 'PT',
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);
create unique index companies_org_nif_key on public.companies (organization_id, nif) where nif is not null;
create index companies_org_name_idx on public.companies (organization_id, lower(name));

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  company_id uuid,
  full_name text not null,
  email text,
  phone text,
  job_title text,
  source text,
  -- GDPR: record why and when we hold this person's data.
  legal_basis text not null default 'legitimate_interest'
    check (legal_basis in ('consent', 'contract', 'legitimate_interest')),
  consent_at timestamptz,
  consent_source text,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, company_id) references public.companies (organization_id, id)
    on delete set null (company_id)
);
create unique index contacts_org_email_key on public.contacts (organization_id, lower(email)) where email is not null;
create index contacts_org_name_idx on public.contacts (organization_id, lower(full_name));
create index contacts_company_idx on public.contacts (company_id);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  name text not null,
  unique (organization_id, id)
);
create unique index tags_org_name_key on public.tags (organization_id, lower(name));

create table public.contact_tags (
  organization_id uuid not null default public.current_org_id(),
  contact_id uuid not null,
  tag_id uuid not null,
  primary key (contact_id, tag_id),
  foreign key (organization_id, contact_id) references public.contacts (organization_id, id) on delete cascade,
  foreign key (organization_id, tag_id) references public.tags (organization_id, id) on delete cascade
);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id(),
  contact_id uuid not null,
  kind text not null default 'note' check (kind in ('note', 'call', 'email', 'meeting', 'whatsapp')),
  body text not null,
  occurred_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  foreign key (organization_id, contact_id) references public.contacts (organization_id, id) on delete cascade
);
create index interactions_contact_idx on public.interactions (contact_id, occurred_at desc);

do $$
declare t text;
begin
  foreach t in array array['companies', 'contacts', 'tags', 'contact_tags', 'interactions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "members manage own organization rows" on public.%I for all to authenticated
         using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))', t);
  end loop;
end $$;
