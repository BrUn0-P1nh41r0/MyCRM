-- Manual order of project tasks inside a column. New tasks go to the end (the default grows with time);
-- the app places a moved task between its neighbours (average of the two positions).
alter table public.project_tasks add column position double precision not null default (extract(epoch from clock_timestamp()) * 1000);
update public.project_tasks set position = extract(epoch from created_at) * 1000;
