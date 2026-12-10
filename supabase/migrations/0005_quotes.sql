-- Seller details used on quotes. Editable by the organization's owner (RLS policy from 0001).
alter table public.organizations
  add column legal_name text, add column nif text, add column address text,
  add column email text, add column phone text, add column website text, add column iban text;
grant update (name, legal_name, nif, address, email, phone, website, iban) on public.organizations to authenticated;

-- Per-organization, per-year counter behind numbers like 2026/001. Only the trigger below touches it.
create table public.quote_counters (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  year int not null,
  last_number int not null,
  primary key (organization_id, year)
);
alter table public.quote_counters enable row level security;
revoke all on public.quote_counters from authenticated, anon;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  number text not null,
  deal_id uuid,
  contact_id uuid,
  company_id uuid,
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'rejected')),
  language text not null default 'pt-PT' check (language in ('pt-PT', 'en')),
  issue_date date not null default current_date,
  valid_until date,
  notes text,
  sent_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete set null (deal_id),
  foreign key (organization_id, contact_id) references public.contacts (organization_id, id) on delete set null (contact_id),
  foreign key (organization_id, company_id) references public.companies (organization_id, id) on delete set null (company_id)
);
create index quotes_deal_idx on public.quotes (deal_id);
create index quotes_org_created_idx on public.quotes (organization_id, created_at desc);

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id(),
  quote_id uuid not null,
  position int not null default 0,
  description text not null,
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  vat_rate numeric(5, 2) not null default 23 check (vat_rate between 0 and 100),
  foreign key (organization_id, quote_id) references public.quotes (organization_id, id) on delete cascade
);
create index quote_items_quote_idx on public.quote_items (quote_id, position);

-- Gapless-per-year numbering: the number comes only from the counter and can never be edited.
create function public.assign_quote_number() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare y int := extract(year from new.issue_date)::int; n int;
begin
  insert into public.quote_counters (organization_id, year, last_number) values (new.organization_id, y, 1)
  on conflict (organization_id, year) do update set last_number = public.quote_counters.last_number + 1
  returning last_number into n;
  new.number := y || '/' || lpad(n::text, 3, '0');
  return new;
end $$;
create trigger quotes_assign_number before insert on public.quotes for each row execute function public.assign_quote_number();

create function public.lock_quote_number() returns trigger language plpgsql
as $$ begin new.number := old.number; new.organization_id := old.organization_id; return new; end $$;
create trigger quotes_lock_number before update on public.quotes for each row execute function public.lock_quote_number();
revoke execute on function public.assign_quote_number() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['quotes', 'quote_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "members manage own organization rows" on public.%I for all to authenticated
         using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))', t);
  end loop;
end $$;
