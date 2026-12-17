-- Every task sits in a column: status and priority can no longer be emptied by hand (the app never does).
-- Safe to run after 0022: every row was backfilled there and the trigger fills new ones.
alter table public.tasks
  alter column status set not null,
  alter column priority set not null;
