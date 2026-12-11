-- 999999990 is the Portuguese "consumidor final" (generic customer) NIF, used when a customer gives no NIF, so many
-- companies may share it. Every other NIF stays unique per organization.
drop index public.companies_org_nif_key;
create unique index companies_org_nif_key on public.companies (organization_id, nif) where nif is not null and nif <> '999999990';
