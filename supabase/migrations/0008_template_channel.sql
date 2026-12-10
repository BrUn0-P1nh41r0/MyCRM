-- Templates now belong to a channel. WhatsApp messages have no subject.
alter table public.email_templates
  add column channel text not null default 'email' check (channel in ('email', 'whatsapp')),
  alter column subject drop not null,
  add constraint email_templates_subject_check check (channel = 'whatsapp' or subject is not null);
