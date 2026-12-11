-- Personal API tokens so an assistant (or a script) can use the projects API (/api/v1) as a staff user.
-- Only the SHA-256 of the token is stored; the token itself is shown once when the owner creates it.
-- Nobody can read or write this table through the normal logged-in API: the app reads it with the server-side admin key only.
create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null,
  name text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  foreign key (organization_id, user_id) references public.memberships (organization_id, user_id) on delete cascade
);
alter table public.api_tokens enable row level security;
revoke all on public.api_tokens from anon, authenticated;

-- The API runs with the server-side service key, which has no default table privileges in this project: grant exactly what it needs.
-- No delete on the project tables: the API can create and edit but never delete.
grant select, insert, update, delete on public.api_tokens to service_role;
grant select, insert, update on public.projects, public.project_tasks, public.project_subtasks, public.project_comments to service_role;
