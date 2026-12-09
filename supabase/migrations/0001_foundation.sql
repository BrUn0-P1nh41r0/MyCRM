-- Foundation: tenant-ready from day one. Every business table carries organization_id
-- and is protected by RLS through is_org_member().

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index memberships_user_id_idx on public.memberships (user_id);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  locale text not null default 'pt-PT' check (locale in ('pt-PT', 'en')),
  created_at timestamptz not null default now()
);

-- SECURITY DEFINER so policies can read memberships without recursing into its own RLS.
create function public.is_org_member(org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = (select auth.uid())
  );
$$;

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.profiles enable row level security;

create policy "members read their organizations" on public.organizations
  for select to authenticated using (public.is_org_member(id));
create policy "owners update their organizations" on public.organizations
  for update to authenticated using (
    exists (select 1 from public.memberships m
            where m.organization_id = id and m.user_id = (select auth.uid()) and m.role = 'owner')
  );

create policy "users read own memberships" on public.memberships
  for select to authenticated using (user_id = (select auth.uid()));

create policy "users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "users update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()));

-- On signup: create the profile plus a personal organization with the user as owner.
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare org_id uuid;
begin
  insert into public.profiles (id) values (new.id);
  insert into public.organizations (name) values ('My company') returning id into org_id;
  insert into public.memberships (organization_id, user_id, role) values (org_id, new.id, 'owner');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep helper functions off the public API surface.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_org_member(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;

-- This project does not auto-grant table access to API roles, so grant it explicitly.
-- RLS still decides which rows each user sees; anon gets nothing.
grant usage on schema public to authenticated;
grant select on public.organizations, public.memberships to authenticated;
grant select, update on public.profiles to authenticated;
grant update (name) on public.organizations to authenticated;
-- Future tables created by migrations get the same access (RLS must be enabled on each).
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
