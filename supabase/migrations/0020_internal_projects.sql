-- A project can be marked internal (your own company, for example building the CRM itself): it then has no client company.
alter table public.projects
  add column internal boolean not null default false,
  add constraint projects_internal_no_company check (not (internal and company_id is not null));
