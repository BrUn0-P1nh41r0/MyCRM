-- Provider switched from Microsoft to Google before any mailbox was ever connected (the table was empty).
alter table public.mail_connections drop constraint mail_connections_provider_check;
alter table public.mail_connections drop column inbox_link, drop column sent_link, add column history_id text;
alter table public.mail_connections alter column provider set default 'google';
alter table public.mail_connections add constraint mail_connections_provider_check check (provider = 'google');
