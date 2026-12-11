-- A deal has at most one quote: several quotes in different states made the deal's stage ambiguous (the stage follows its quote).
-- Where a deal already had more than one, the newest keeps the link and the older ones stay as ordinary quotes of the
-- company (nothing is deleted). Unlinking is allowed on sent quotes too (the freeze trigger only blocks linking to something else).
update public.quotes q set deal_id = null
where q.deal_id is not null and exists (
  select 1 from public.quotes n where n.deal_id = q.deal_id and (n.created_at, n.id) > (q.created_at, q.id));
create unique index quotes_one_per_deal on public.quotes (deal_id) where deal_id is not null;
