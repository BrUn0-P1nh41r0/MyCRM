-- Connected mailbox. The refresh token is AES-GCM encrypted by the app (key lives in an env var, not here),
-- and the row belongs to one user, not the whole organization: a future teammate must not reach it.
create table public.mail_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  provider text not null default 'microsoft' check (provider = 'microsoft'),
  email text not null,
  refresh_token_enc text not null,
  inbox_link text,
  sent_link text,
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  unique (user_id, provider)
);
alter table public.mail_connections enable row level security;
create policy "owner manages own connection" on public.mail_connections for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_org_member(organization_id));

alter table public.interactions
  add column direction text check (direction in ('in', 'out')),
  add column subject text,
  add column external_id text,
  add column link text;
-- One row per (contact, message): sending from the CRM and syncing Sent Items must not log it twice.
create unique index interactions_external_idx on public.interactions (organization_id, contact_id, external_id);

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_org_id() references public.organizations(id) on delete cascade,
  name text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.email_templates enable row level security;
create policy "members manage own organization rows" on public.email_templates for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
