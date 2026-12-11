-- Which pipeline stages each user keeps hidden on their board. Per user (own profile row, already readable and
-- updatable by that user only), so it follows them to any browser.
alter table public.profiles
  add column pipeline_hidden text[] not null default '{}'
  check (pipeline_hidden <@ array['lead', 'contacted', 'discovery_call', 'proposal_sent', 'negotiation', 'won', 'in_production', 'delivered', 'lost']);
