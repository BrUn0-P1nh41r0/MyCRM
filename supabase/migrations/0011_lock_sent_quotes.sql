-- A quote that has left draft (sent, accepted, rejected) is frozen: the customer holds a PDF of it, and its number
-- must stay meaningful. Status changes stay allowed, so "back to draft" is the deliberate way to edit again.
-- Enforced in the database so it also holds for any client that talks to the API directly.
create function public.guard_sent_quote() returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'quote_locked'; end if;
    return old;
  end if;
  -- Linking to nothing is allowed: deleting a contact, company or deal sets these to null (GDPR erasure must keep working).
  if old.status <> 'draft' and (
       new.issue_date is distinct from old.issue_date or new.valid_until is distinct from old.valid_until
    or new.language is distinct from old.language or new.notes is distinct from old.notes
    or (new.contact_id is not null and new.contact_id is distinct from old.contact_id)
    or (new.company_id is not null and new.company_id is distinct from old.company_id)
    or (new.deal_id is not null and new.deal_id is distinct from old.deal_id)) then
    raise exception 'quote_locked';
  end if;
  return new;
end $$;
create trigger quotes_guard_sent before update or delete on public.quotes
  for each row execute function public.guard_sent_quote();

create function public.guard_sent_quote_items() returns trigger language plpgsql set search_path = ''
as $$
declare s text;
begin
  select status into s from public.quotes where id = coalesce(new.quote_id, old.quote_id);
  -- No row means the whole quote is being deleted (a draft, see above): its lines may go with it.
  if s is not null and s <> 'draft' then raise exception 'quote_locked'; end if;
  return coalesce(new, old);
end $$;
create trigger quote_items_guard_sent before insert or update or delete on public.quote_items
  for each row execute function public.guard_sent_quote_items();
