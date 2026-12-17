#!/usr/bin/env python3
"""Database security tests: who can see, change and delete what, and the quote and deal rules.

Runs against the Supabase project through the Management API, as three throwaway users (a.test.invalid, b.test.invalid,
m.test.invalid) that it creates and removes itself. Each scenario runs inside one transaction that is rolled back,
so no business data is ever left behind. Run it after every change to a migration:

    SUPABASE_ACCESS_TOKEN=... python3 supabase/tests/run.py

The project is read from NEXT_PUBLIC_SUPABASE_URL (environment or .env.local), or SUPABASE_PROJECT_REF.
Exit code 1 if anything fails.
"""
import json, os, re, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def project_ref():
    if os.environ.get("SUPABASE_PROJECT_REF"):
        return os.environ["SUPABASE_PROJECT_REF"]
    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "")
    if not url and os.path.exists(f"{ROOT}/.env.local"):
        m = re.search(r"^NEXT_PUBLIC_SUPABASE_URL=(.*)$", open(f"{ROOT}/.env.local").read(), re.M)
        url = m.group(1) if m else ""
    m = re.match(r"https://([a-z0-9]+)\.supabase\.co", url.strip())
    if not m:
        sys.exit("Set SUPABASE_PROJECT_REF (or NEXT_PUBLIC_SUPABASE_URL).")
    return m.group(1)


REF = project_ref()


def q(sql):
    """Returns (rows, error_text)."""
    headers = {"Content-Type": "application/json"}
    if os.environ.get("SUPABASE_ACCESS_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["SUPABASE_ACCESS_TOKEN"]
    for _ in range(4):
        req = urllib.request.Request(f"https://api.supabase.com/v1/projects/{REF}/database/query", data=json.dumps({"query": sql}).encode(), headers=headers)
        try:
            return json.load(urllib.request.urlopen(req)), None
        except urllib.error.HTTPError as e:
            if e.code < 500:
                return None, json.loads(e.read().decode()).get("message", "")
            time.sleep(3)
    return None, "Supabase API unavailable"


A, B, M = ("99999999-9999-9999-9999-99999999990%d" % i for i in (1, 2, 3))
NIL = "00000000-0000-0000-0000-000000000000"


def cleanup():
    ids = f"'{A}','{B}','{M}'"
    rows, _ = q(f"select distinct organization_id from public.memberships where user_id in ({ids})")
    orgs = ",".join(f"'{r['organization_id']}'" for r in rows or [])
    q(f"delete from auth.users where id in ({ids})")
    if orgs:  # only the organizations these test users created
        q(f"delete from public.organizations where id in ({orgs})")


def setup():
    cleanup()
    users = ",".join(f"('{u}','{NIL}','authenticated','authenticated','{n}@test.invalid')" for u, n in ((A, "a"), (B, "b"), (M, "m")))
    _, err = q(f"insert into auth.users (id, instance_id, aud, role, email) values {users}")
    if err:
        sys.exit("setup failed: " + err)
    # The signup trigger gave each user their own organization. M joins A's as a member, like the Team section does.
    _, err = q(f"""insert into public.memberships (organization_id, user_id, role) select organization_id, '{M}', 'member' from public.memberships where user_id = '{A}';
        delete from public.organizations where id in (select organization_id from public.memberships where user_id = '{M}' and role = 'owner')""")
    if err:
        sys.exit("setup failed: " + err)
    rows, _ = q(f"select user_id, organization_id from public.memberships where user_id in ('{A}','{B}')")
    org = {r["user_id"]: r["organization_id"] for r in rows}
    return org[A], org[B]


def sql_as(user):
    return f"""perform set_config('request.jwt.claims', '{{"sub":"{user}","role":"authenticated"}}', true); set local role authenticated;"""


# affected(): rows changed by a statement, or -1 if it was refused with an error. Row-level security refuses silently (0 rows).
HELPERS = """create function pg_temp.affected(stmt text) returns int language plpgsql as $f$
declare n int; begin execute stmt; get diagnostics n = row_count; return n; exception when others then return -1; end $f$;
"""
TABLES = "'companies','contacts','tags','contact_tags','interactions','deals','tasks','task_subtasks','task_comments','projects','project_tasks','project_subtasks','project_comments','project_task_activity','quotes','quote_items','email_templates','automations'"

# One entry per scenario. <<AS_A>>, <<AS_B>>, <<AS_M>> switch user; <<ORG_A>>, <<ORG_B>> are organization ids.
# A and B own separate organizations, M is a member (staff) of A's. The block ends in `raise exception 'SCENARIO_OK'` (rolls back).
SCENARIOS = {}

SCENARIOS["another organization sees, changes and deletes nothing"] = """
declare t text; n int; k uuid; c uuid; d uuid; qt uuid; tg uuid; pr uuid; pt uuid;
begin
  <<AS_A>>
  insert into public.companies (name) values ('Co A') returning id into c;
  insert into public.contacts (full_name, email) values ('Ana', 'ana@a.pt') returning id into k;
  insert into public.tags (name) values ('tagA') returning id into tg;
  insert into public.contact_tags (contact_id, tag_id) values (k, tg);
  insert into public.interactions (contact_id, body) values (k, 'note');
  insert into public.deals (title) values ('Deal A') returning id into d;
  insert into public.tasks (title, due_date) values ('Task A', '2030-01-01');
  insert into public.projects (name) values ('Project A') returning id into pr;
  insert into public.project_tasks (project_id, title) values (pr, 'PT A') returning id into pt;
  insert into public.project_subtasks (task_id, title) values (pt, 'Sub A');
  insert into public.project_comments (task_id, body) values (pt, 'Comment A');
  insert into public.quotes (deal_id, contact_id) values (d, k) returning id into qt;
  insert into public.quote_items (quote_id, description) values (qt, 'Line');
  insert into public.email_templates (name, body, subject) values ('T', 'b', 's');
  insert into public.automations (trigger, stage, title) values ('enter', 'lead', 'x');
  reset role;
  <<AS_B>>
  foreach t in array array[""" + TABLES + """] loop
    execute format('select count(*) from public.%I', t) into n;
    assert n = 0, 'B can read ' || t;
    assert pg_temp.affected(format('update public.%I set organization_id = organization_id', t)) = 0, 'B can update ' || t;
    assert pg_temp.affected(format('delete from public.%I', t)) = 0, 'B can delete ' || t;
  end loop;
  assert pg_temp.affected(format('insert into public.tasks (organization_id, title, due_date) values (%L, ''x'', ''2030-01-01'')', '<<ORG_A>>')) = -1, 'B can write into A''s organization';
  assert pg_temp.affected(format('insert into public.tasks (title, due_date, contact_id) values (''x'', ''2030-01-01'', %L)', k)) = -1, 'B can link A''s contact';
  assert pg_temp.affected(format('insert into public.quotes (deal_id) values (%L)', d)) = -1, 'B can link A''s deal';
  assert pg_temp.affected(format('insert into public.project_tasks (project_id, title) values (%L, ''x'')', pr)) = -1, 'B can add a task to A''s project';
  assert pg_temp.affected(format('insert into public.project_comments (task_id, body) values (%L, ''x'')', pt)) = -1, 'B can comment on A''s task';
  assert (select count(*) from public.organizations) = 1, 'B sees another organization';
  reset role;
  set local role anon;
  assert pg_temp.affected('select count(*) from public.contacts') = -1, 'signed-out visitors can read contacts';
  assert pg_temp.affected('select count(*) from public.mail_connections') = -1, 'signed-out visitors can read mailboxes';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["a mailbox belongs to one user, not the whole organization"] = """
declare n int;
begin
  <<AS_A>>
  insert into public.mail_connections (email, refresh_token_enc) values ('a@gmail.test', 'enc');
  reset role;
  <<AS_M>>
  assert (select count(*) from public.mail_connections) = 0, 'a teammate can see the mailbox';
  assert pg_temp.affected('update public.mail_connections set email = ''evil@x.com''') = 0, 'a teammate can change the mailbox';
  assert pg_temp.affected('delete from public.mail_connections') = 0, 'a teammate can delete the mailbox';
  assert pg_temp.affected(format('insert into public.mail_connections (user_id, email, refresh_token_enc) values (%L, ''m@x.com'', ''e'')', '<<A>>')) = -1, 'a teammate can plant a mailbox for someone else';
  reset role;
  <<AS_A>>
  assert (select email from public.mail_connections) = 'a@gmail.test', 'owner lost the mailbox';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["staff can create and edit but only the owner can delete"] = """
declare k uuid; d uuid; qt uuid; it uuid; tg uuid; t text;
begin
  <<AS_A>>
  insert into public.contacts (full_name) values ('Ana') returning id into k;
  insert into public.deals (title) values ('D') returning id into d;
  insert into public.tasks (title, due_date) values ('T', '2030-01-01');
  insert into public.quotes (contact_id) values (k) returning id into qt;
  insert into public.quote_items (quote_id, description) values (qt, 'L') returning id into it;
  insert into public.tags (name) values ('x') returning id into tg;
  insert into public.contact_tags (contact_id, tag_id) values (k, tg);
  insert into public.interactions (contact_id, body) values (k, 'n');
  insert into public.email_templates (name, body, subject) values ('T', 'b', 's');
  insert into public.automations (trigger, stage, title) values ('enter', 'lead', 'x');
  assert (select count(*) from public.memberships) = 2, 'the owner cannot list the team';
  reset role;
  <<AS_M>>
  assert (select count(*) from public.contacts) = 1, 'staff cannot see the organization''s contacts';
  assert pg_temp.affected('insert into public.contacts (full_name) values (''Bea'')') = 1, 'staff cannot create';
  assert pg_temp.affected('update public.contacts set job_title = ''dev''') >= 1, 'staff cannot edit';
  foreach t in array array['companies','contacts','tags','interactions','deals','tasks','quotes','email_templates','automations'] loop
    assert pg_temp.affected(format('delete from public.%I', t)) = 0, 'staff can delete ' || t;
  end loop;
  assert pg_temp.affected(format('delete from public.quote_items where id = %L', it)) = 1, 'staff cannot remove a quote line';
  assert pg_temp.affected(format('delete from public.contact_tags where contact_id = %L', k)) = 1, 'staff cannot remove a tag link';
  assert pg_temp.affected('update public.organizations set name = name') = 0, 'staff can edit company details';
  assert (select count(*) from public.memberships) = 1, 'staff can see other members';
  assert pg_temp.affected(format('insert into public.memberships (organization_id, user_id, role) values (%L, %L, ''owner'')', '<<ORG_A>>', '<<M>>')) = -1, 'staff can make themselves owner';
  reset role;
  <<AS_A>>
  assert pg_temp.affected('update public.organizations set name = name') = 1, 'owner cannot edit company details';
  assert pg_temp.affected('delete from public.contacts') >= 1, 'owner cannot delete';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["quotes: numbering, and frozen once sent"] = """
declare y text := to_char(current_date, 'YYYY'); q1 uuid; q2 uuid; qb uuid; it uuid; k uuid; s text;
begin
  <<AS_A>>
  insert into public.quotes default values returning id, number into q1, s;
  assert s = y || '/001', 'first number is ' || s;
  insert into public.quotes default values returning id, number into q2, s;
  assert s = y || '/002', 'second number is ' || s;
  update public.quotes set number = 'X' where id = q1;
  assert (select number from public.quotes where id = q1) = y || '/001', 'a quote number can be edited';
  reset role;
  <<AS_B>>
  insert into public.quotes default values returning number into s;
  assert s = y || '/001', 'numbering is not per organization: ' || s;
  reset role;
  <<AS_A>>
  insert into public.contacts (full_name) values ('Ana') returning id into k;
  update public.quotes set contact_id = k where id = q2;
  insert into public.quote_items (quote_id, description) values (q2, 'Site') returning id into it;
  assert pg_temp.affected(format('update public.quotes set notes = ''draft edit'' where id = %L', q2)) = 1, 'a draft cannot be edited';
  update public.quotes set status = 'sent', sent_at = now() where id = q2;
  assert pg_temp.affected(format('update public.quotes set notes = ''x'' where id = %L', q2)) = -1, 'sent quote notes can be edited';
  assert pg_temp.affected(format('update public.quotes set issue_date = ''2020-01-01'' where id = %L', q2)) = -1, 'sent quote date can be edited';
  assert pg_temp.affected(format('insert into public.quote_items (quote_id, description) values (%L, ''Extra'')', q2)) = -1, 'a line can be added to a sent quote';
  assert pg_temp.affected(format('update public.quote_items set unit_price = 1 where id = %L', it)) = -1, 'a line of a sent quote can be edited';
  assert pg_temp.affected(format('delete from public.quote_items where id = %L', it)) = -1, 'a line of a sent quote can be deleted';
  assert pg_temp.affected(format('delete from public.quotes where id = %L', q2)) = -1, 'a sent quote can be deleted';
  assert pg_temp.affected(format('update public.quotes set status = ''accepted'', responded_at = now() where id = %L', q2)) = 1, 'a sent quote cannot be accepted';
  delete from public.contacts where id = k;
  assert (select contact_id from public.quotes where id = q2) is null, 'erasing a contact must keep the quote and clear the link';
  update public.quotes set status = 'draft', responded_at = null where id = q2;
  assert pg_temp.affected(format('update public.quotes set notes = ''again'' where id = %L', q2)) = 1, 'back to draft does not unlock';
  assert pg_temp.affected(format('delete from public.quotes where id = %L', q2)) = 1, 'a draft cannot be deleted';
  assert (select count(*) from public.quote_items where id = it) = 0, 'lines survived their quote';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["deals and tasks: rules the database keeps"] = """
declare d uuid; t0 timestamptz;
begin
  <<AS_A>>
  insert into public.deals (title) values ('D') returning id into d;
  assert pg_temp.affected(format('update public.deals set stage = ''lost'' where id = %L', d)) = -1, 'a lost deal needs a reason';
  assert pg_temp.affected(format('update public.deals set stage = ''lost'', lost_reason = ''preco'' where id = %L', d)) = 1, 'a lost deal with a reason is refused';
  update public.deals set stage = 'lead', lost_reason = null where id = d;
  update public.deals set stage_changed_at = now() - interval '9 days' where id = d;
  update public.deals set title = 'renamed' where id = d;
  assert (select stage_changed_at from public.deals where id = d) < now() - interval '8 days', 'renaming a deal reset the time in stage';
  update public.deals set stage = 'contacted' where id = d;
  assert (select stage_changed_at from public.deals where id = d) > now() - interval '1 hour', 'changing stage did not reset the time in stage';
  insert into public.tasks (title, due_date, auto_key) values ('one', '2030-01-01', 'k1');
  assert pg_temp.affected('insert into public.tasks (title, due_date, auto_key) values (''two'', ''2030-01-01'', ''k1'')') = -1, 'an automation can create the same task twice';
  assert pg_temp.affected('insert into public.tasks (title, due_date) values (''a'', ''2030-01-01''), (''b'', ''2030-01-01'')') = 2, 'manual tasks must not collide';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["each user got an organization at signup"] = """
begin
  assert (select count(*) from public.memberships where user_id = '<<A>>' and role = 'owner') = 1, 'A is not an owner';
  assert (select count(*) from public.memberships where user_id = '<<B>>' and role = 'owner') = 1, 'B is not an owner';
  assert (select count(*) from public.memberships where user_id = '<<M>>') = 1, 'M has more than one membership';
  assert (select role from public.memberships where user_id = '<<M>>') = 'member', 'M is not a member';
  assert (select count(*) from public.profiles where id in ('<<A>>', '<<B>>', '<<M>>')) = 3, 'a profile is missing';
  raise exception 'SCENARIO_OK';
end"""


SCENARIOS["restore: owner only, empty organization only, numbers kept"] = """
declare y text := to_char(current_date, 'YYYY'); bk jsonb := '{}'; t text; r jsonb; res jsonb; k uuid; q1 uuid; s text; pr uuid; pt uuid;
begin
  <<AS_A>>
  insert into public.contacts (full_name, email) values ('Ana', 'ana@a.pt') returning id into k;
  insert into public.interactions (contact_id, body) values (k, 'note');
  insert into public.projects (name) values ('Site') returning id into pr;
  insert into public.project_tasks (project_id, title, assignee_id) values (pr, 'Build', '<<M>>') returning id into pt;
  insert into public.project_subtasks (task_id, title) values (pt, 'Wire it');
  insert into public.project_comments (task_id, body) values (pt, 'Looks good');
  insert into public.quotes (contact_id) values (k) returning id into q1;
  insert into public.quote_items (quote_id, description, unit_price) values (q1, 'Site', 100);
  insert into public.quotes default values;
  update public.quotes set status = 'sent', sent_at = now() where id = q1;
  update public.organizations set nif = '123456789';
  foreach t in array array['organizations', """ + TABLES + """] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into r;
    bk := bk || jsonb_build_object(t, r);
  end loop;
  assert pg_temp.affected(format('select public.restore_backup(%L::jsonb)', bk)) = -1, 'restore ran over existing data';
  -- empty A's organization (as if the data were lost) so that staff are refused for being staff, not for the data
  update public.quotes set status = 'draft';
  delete from public.quotes; delete from public.interactions; delete from public.contacts; delete from public.projects;
  reset role;
  <<AS_M>>
  assert pg_temp.affected(format('select public.restore_backup(%L::jsonb)', bk)) = -1, 'staff can restore';
  reset role;
  set local role anon;
  assert pg_temp.affected(format('select public.restore_backup(%L::jsonb)', bk)) = -1, 'signed-out visitors can restore';
  reset role;
  <<AS_B>>
  assert pg_temp.affected('select public.restore_backup(''{"contacts": 5}''::jsonb)') = -1, 'a malformed file was accepted';
  res := public.restore_backup(bk);
  assert (res ->> 'contacts')::int = 1 and (res ->> 'quotes')::int = 2 and (res ->> 'quote_items')::int = 1, 'counts ' || res::text;
  assert (select count(*) from public.quotes where number = y || '/001' and status = 'sent' and id = q1) = 1, 'quote number or status not kept';
  assert (select count(*) from public.quote_items where quote_id = q1) = 1, 'sent quote lost its line';
  assert (select created_by from public.interactions limit 1) is null, 'created_by kept';
  assert (res ->> 'projects')::int = 1 and (res ->> 'project_tasks')::int = 1, 'projects not restored ' || res::text;
  assert (res ->> 'project_subtasks')::int = 1 and (res ->> 'project_comments')::int = 1, 'subtasks or comments not restored ' || res::text;
  assert (select created_by from public.project_comments limit 1) is null, 'comment author kept';
  assert (select assignee_id from public.project_tasks limit 1) is null, 'assignee kept';
  assert (select nif from public.organizations) = '123456789', 'company details not restored';
  insert into public.quotes default values returning number into s;
  assert s = y || '/003', 'numbering did not continue: ' || s;
  assert pg_temp.affected(format('update public.quotes set notes = ''x'' where id = %L', q1)) = -1, 'restored sent quote is not frozen';
  assert pg_temp.affected('select public.restore_backup(''{}''::jsonb)') = -1, 'restore ran over existing data (no clash to hide it)';
  reset role;
  assert (select count(*) from pg_trigger where tgname in ('quotes_assign_number', 'quote_items_guard_sent') and tgenabled = 'O') = 2, 'triggers left off';
  raise exception 'SCENARIO_OK';
end"""


SCENARIOS["hidden pipeline stages: own profile only, valid stages only"] = """
begin
  <<AS_A>>
  assert pg_temp.affected('update public.profiles set pipeline_hidden = array[''lead'', ''lost'']') = 1, 'a user cannot save their hidden stages';
  assert pg_temp.affected('update public.profiles set pipeline_hidden = array[''nonsense'']') = -1, 'an invalid stage was accepted';
  assert pg_temp.affected(format('update public.profiles set pipeline_hidden = array[''won''] where id = %L', '<<B>>')) = 0, 'a user changed someone else''s profile';
  reset role;
  <<AS_B>>
  assert (select count(*) from public.profiles where pipeline_hidden <> '{}') = 0, 'B can see or has A''s hidden stages';
  reset role;
  raise exception 'SCENARIO_OK';
end"""


SCENARIOS["a deal has at most one quote"] = """
declare d uuid; q1 uuid;
begin
  <<AS_A>>
  insert into public.deals (title) values ('D') returning id into d;
  insert into public.quotes (deal_id) values (d) returning id into q1;
  assert pg_temp.affected(format('insert into public.quotes (deal_id) values (%L)', d)) = -1, 'a second quote on one deal was accepted';
  assert pg_temp.affected('insert into public.quotes default values') = 1, 'quotes without a deal are limited';
  assert pg_temp.affected('insert into public.quotes default values') = 1, 'a second quote without a deal is refused';
  update public.quotes set status = 'sent', sent_at = now() where id = q1;
  assert pg_temp.affected(format('update public.quotes set deal_id = null where id = %L', q1)) = 1, 'a sent quote cannot be unlinked';
  assert pg_temp.affected(format('insert into public.quotes (deal_id) values (%L)', d)) = 1, 'the deal stayed blocked after unlinking';
  reset role;
  raise exception 'SCENARIO_OK';
end"""


SCENARIOS["NIF: unique per organization, except the generic consumer NIF"] = """
begin
  <<AS_A>>
  insert into public.companies (name, nif) values ('A1', '501964843');
  assert pg_temp.affected('insert into public.companies (name, nif) values (''A2'', ''501964843'')') = -1, 'a repeated NIF was accepted';
  assert pg_temp.affected('insert into public.companies (name, nif) values (''G1'', ''999999990'')') = 1, 'generic NIF refused';
  assert pg_temp.affected('insert into public.companies (name, nif) values (''G2'', ''999999990'')') = 1, 'generic NIF can be used only once';
  reset role;
  <<AS_B>>
  assert pg_temp.affected('insert into public.companies (name, nif) values (''B1'', ''501964843'')') = 1, 'another organization cannot reuse a NIF';
  reset role;
  raise exception 'SCENARIO_OK';
end"""


SCENARIOS["projects: staff edit, owner deletes, assignee must be a teammate"] = """
declare pr uuid; pt uuid; c uuid;
begin
  <<AS_A>>
  insert into public.companies (name) values ('Co') returning id into c;
  insert into public.projects (name, company_id) values ('Site', c) returning id into pr;
  insert into public.project_tasks (project_id, title, assignee_id) values (pr, 'Design', '<<M>>') returning id into pt;
  assert pg_temp.affected(format('insert into public.projects (name, internal, company_id) values (''Own'', true, %L)', c)) = -1, 'an internal project got a client company';
  assert pg_temp.affected('insert into public.projects (name, internal) values (''Own'', true)') = 1, 'cannot create an internal project';
  insert into public.project_tasks (project_id, title) values (pr, 'second');
  assert (select position from public.project_tasks where title = 'second') > (select position from public.project_tasks where id = pt), 'new tasks do not go to the end';
  assert pg_temp.affected(format('insert into public.project_tasks (project_id, title, assignee_id) values (%L, ''x'', %L)', pr, '<<B>>')) = -1, 'assigned to someone outside the organization';
  assert pg_temp.affected(format('update public.project_tasks set status = ''bogus'' where id = %L', pt)) = -1, 'bad status accepted';
  reset role;
  <<AS_M>>
  assert (select count(*) from public.project_tasks) = 2, 'staff cannot read project tasks';
  assert pg_temp.affected(format('update public.project_tasks set status = ''in_review'' where id = %L', pt)) = 1, 'staff cannot move a task';
  assert pg_temp.affected(format('insert into public.project_tasks (project_id, title) values (%L, ''m task'')', pr)) = 1, 'staff cannot add a task';
  assert pg_temp.affected('delete from public.project_tasks') = 0, 'staff can delete tasks';
  assert pg_temp.affected('delete from public.projects') = 0, 'staff can delete projects';
  reset role;
  <<AS_A>>
  delete from public.companies;
  assert (select count(*) from public.projects where company_id is not null) = 0, 'project kept a deleted company';
  delete from public.projects;
  assert (select count(*) from public.project_tasks) = 0, 'tasks outlived their project';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["subtasks and comments: staff edit, only the owner removes subtasks, comments only by author or owner"] = """
declare pr uuid; pt uuid; ca uuid; st uuid;
begin
  <<AS_A>>
  insert into public.projects (name) values ('Site') returning id into pr;
  insert into public.project_tasks (project_id, title) values (pr, 'Design') returning id into pt;
  insert into public.project_comments (task_id, body) values (pt, 'from owner') returning id into ca;
  reset role;
  <<AS_M>>
  insert into public.project_subtasks (task_id, title) values (pt, 'check') returning id into st;
  assert pg_temp.affected(format('update public.project_subtasks set done = true where id = %L', st)) = 1, 'staff cannot tick a subtask';
  assert pg_temp.affected(format('delete from public.project_comments where id = %L', ca)) = 0, 'staff can delete the owner''s comment';
  insert into public.project_comments (task_id, body) values (pt, 'from staff');
  assert (select count(*) from public.project_comments) = 2, 'staff cannot comment';
  assert pg_temp.affected(format('update public.project_comments set body = ''edited'' where id = %L', ca)) = 0, 'comments can be edited';
  assert pg_temp.affected('delete from public.project_comments where created_by = auth.uid()') = 1, 'staff cannot delete their own comment';
  assert pg_temp.affected(format('delete from public.project_subtasks where id = %L', st)) = 0, 'staff can remove a subtask';
  insert into public.project_comments (task_id, body) values (pt, 'again from staff');
  reset role;
  <<AS_A>>
  assert pg_temp.affected('delete from public.project_comments') = 2, 'owner cannot delete comments';
  assert pg_temp.affected(format('delete from public.project_subtasks where id = %L', st)) = 1, 'owner cannot remove a subtask';
  insert into public.project_subtasks (task_id, title) values (pt, 'x');
  insert into public.project_comments (task_id, body) values (pt, 'y');
  delete from public.project_tasks;
  assert (select count(*) from public.project_subtasks) + (select count(*) from public.project_comments) = 0, 'subtasks or comments outlived the task';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

SCENARIOS["API tokens: unreachable for logged-in users, owner included"] = """
begin
  <<AS_A>>
  assert pg_temp.affected('select count(*) from public.api_tokens') = -1, 'owner can read tokens through the normal API';
  assert pg_temp.affected(format('insert into public.api_tokens (organization_id, user_id, name, token_hash) values (%L, %L, ''x'', ''h'')', '<<ORG_A>>', '<<M>>')) = -1, 'owner can create tokens through the normal API';
  reset role;
  <<AS_M>>
  assert pg_temp.affected('select count(*) from public.api_tokens') = -1, 'staff can read tokens';
  reset role;
  set local role anon;
  assert pg_temp.affected('select count(*) from public.api_tokens') = -1, 'signed-out visitors can read tokens';
  reset role;
  raise exception 'SCENARIO_OK';
end"""

def main():
    org_a, org_b = setup()
    failed = 0
    try:
        for name, body in SCENARIOS.items():
            sql = HELPERS + "do $$\n" + body + "\n$$;"
            for k, v in {"<<AS_A>>": sql_as(A), "<<AS_B>>": sql_as(B), "<<AS_M>>": sql_as(M), "<<ORG_A>>": org_a, "<<ORG_B>>": org_b, "<<A>>": A, "<<B>>": B, "<<M>>": M}.items():
                sql = sql.replace(k, v)
            _, err = q(sql)
            if err and "SCENARIO_OK" in err:
                print(f"PASS  {name}")
            else:
                failed += 1
                print(f"FAIL  {name}\n      {(err or 'no result').splitlines()[0][:300]}")
    finally:
        cleanup()
    left, _ = q(f"select count(*) c from auth.users where id in ('{A}','{B}','{M}')")
    print(f"\n{len(SCENARIOS) - failed}/{len(SCENARIOS)} passed; test users left: {left[0]['c'] if left else '?'}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
