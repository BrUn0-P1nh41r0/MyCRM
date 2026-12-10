-- Restore from the JSON the owner downloads in /settings (see settings/backup/route.ts).
-- Safe by construction: owner only, and only into an organization that has no business data yet, so it can never
-- overwrite or duplicate anything. Rows are re-homed to the caller's organization (a restore into a fresh project has
-- a new organization id) and "created by" is cleared (the old users do not exist there).
-- Runs as the table owner so it can keep the original quote numbers and add lines to quotes that were already sent:
-- the number and lock triggers are switched off for this one transaction only, then the counter is rebuilt from the numbers.
create function public.restore_backup(data jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  org uuid := public.current_org_id();
  t text; n int; done jsonb := '{}';
  tables text[] := array['companies', 'contacts', 'tags', 'contact_tags', 'interactions', 'deals', 'tasks', 'quotes', 'quote_items', 'email_templates', 'automations'];
begin
  if org is null or not public.can_delete(org) then raise exception 'not_owner'; end if;
  foreach t in array tables loop
    execute format('select count(*) from public.%I where organization_id = $1', t) into n using org;
    if n > 0 then raise exception 'not_empty'; end if;
    if jsonb_typeof(coalesce(data -> t, '[]')) <> 'array' then raise exception 'bad_file'; end if;
  end loop;

  alter table public.quotes disable trigger quotes_assign_number;
  alter table public.quote_items disable trigger quote_items_guard_sent;
  foreach t in array tables loop
    execute format(
      'insert into public.%1$I select * from jsonb_populate_recordset(null::public.%1$I, (select coalesce(jsonb_agg(e || $2), ''[]'') from jsonb_array_elements($1) e))', t)
      using coalesce(data -> t, '[]'), jsonb_build_object('organization_id', org, 'created_by', null);
    get diagnostics n = row_count;
    done := done || jsonb_build_object(t, n);
  end loop;
  alter table public.quotes enable trigger quotes_assign_number;
  alter table public.quote_items enable trigger quote_items_guard_sent;

  insert into public.quote_counters (organization_id, year, last_number)
    select org, split_part(number, '/', 1)::int, max(split_part(number, '/', 2)::int) from public.quotes where organization_id = org group by 2
    on conflict (organization_id, year) do update set last_number = greatest(public.quote_counters.last_number, excluded.last_number);

  -- Company details (name, NIF, IBAN, ...) come back too.
  update public.organizations o set name = coalesce(s.name, o.name), legal_name = s.legal_name, nif = s.nif, address = s.address,
    email = s.email, phone = s.phone, website = s.website, iban = s.iban
  from jsonb_populate_recordset(null::public.organizations, coalesce(data -> 'organizations', '[]')) s
  where o.id = org and s.id = (data -> 'organizations' -> 0 ->> 'id')::uuid;
  return done;
end $$;
revoke execute on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;
