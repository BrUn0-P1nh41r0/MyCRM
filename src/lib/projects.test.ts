import test from "node:test";
import assert from "node:assert/strict";
import { applyEdits, dropEdit, noteEdit, settleEdits, taskPatch, type TaskEdits } from "./projects.ts";

test("a task edit touches only its own field, and empty means null", () => {
  assert.deepEqual(taskPatch("title", "  New  "), { title: "New" });
  assert.deepEqual(taskPatch("description", ""), { description: null });
  assert.deepEqual(taskPatch("due_date", ""), { due_date: null });
  assert.deepEqual(taskPatch("due_date", "2026-12-20"), { due_date: "2026-12-20" });
  assert.deepEqual(taskPatch("assignee_id", ""), { assignee_id: null });
  assert.deepEqual(taskPatch("priority", "high"), { priority: "high" });
});

test("bad values and other columns are refused", () => {
  for (const [f, v] of [["title", "   "], ["title", "x".repeat(301)], ["priority", "huge"], ["due_date", "soon"], ["assignee_id", "bob"], ["organization_id", "x"], ["status", "done"]])
    assert.equal(taskPatch(f, v), null, `${f}=${v.slice(0, 20)}`);
});

test("a task reopened before the page refreshes shows the latest edits", () => {
  const edits: TaskEdits = new Map();
  const base = { description: "BASE", due_date: "2026-12-20" as string | null };
  noteEdit(edits, base, "description", "BASE plus FIRST");
  noteEdit(edits, base, "description", "BASE plus FIRST plus SECOND");
  noteEdit(edits, base, "due_date", "");
  assert.deepEqual(applyEdits(base, edits), { description: "BASE plus FIRST plus SECOND", due_date: null });

  // the first save lands: still older than what was typed
  const middle = { ...base, description: "BASE plus FIRST" };
  settleEdits(edits, middle);
  assert.equal(applyEdits(middle, edits).description, "BASE plus FIRST plus SECOND");

  // the page catches up: nothing left to remember
  settleEdits(edits, { description: "BASE plus FIRST plus SECOND", due_date: null });
  assert.equal(edits.size, 0);
});

test("someone else's change wins, and a failed edit is forgotten", () => {
  const edits: TaskEdits = new Map();
  const base = { description: "BASE" };
  noteEdit(edits, base, "description", "mine");
  assert.equal(applyEdits({ description: "theirs" }, edits).description, "theirs");
  settleEdits(edits, { description: "theirs" });
  assert.equal(edits.size, 0);

  noteEdit(edits, base, "description", "newer");
  dropEdit(edits, "description", "older failure");
  assert.equal(edits.size, 1);
  dropEdit(edits, "description", "newer");
  assert.equal(edits.size, 0);
});

test("board filters combine assignee, priority and due date", async () => {
  const { matchesFilters, NO_FILTERS } = await import("./projects.ts");
  const k = { assignee_id: "u1", priority: "high", due_date: "2030-01-10", status: "todo" };
  const m = (f: object, task: object = {}, today = "2030-01-10") => matchesFilters({ ...k, ...task }, { ...NO_FILTERS, ...f }, today);
  assert.ok(m({}));
  assert.ok(m({ assignee: "u1", priority: "high" }));
  assert.ok(!m({ assignee: "u2" }));
  assert.ok(m({ assignee: "none" }, { assignee_id: null }));
  assert.ok(!m({ priority: "low" }));
  assert.ok(!m({ due: "overdue" }));
  assert.ok(m({ due: "overdue" }, {}, "2030-01-11"));
  assert.ok(!m({ due: "overdue" }, { status: "done" }, "2030-01-11"));
  assert.ok(m({ due: "week" }, {}, "2030-01-04"));
  assert.ok(!m({ due: "week" }, {}, "2030-01-03"));
  assert.ok(!m({ due: "week" }, {}, "2030-01-11"));
  assert.ok(m({ due: "none" }, { due_date: null }));
  assert.ok(!m({ due: "none" }));
});

test("start date and tags are checked; tags are trimmed and deduplicated", async () => {
  const { taskPatch, splitTags } = await import("./projects.ts");
  assert.deepEqual(taskPatch("start_date", "2030-01-02"), { start_date: "2030-01-02" });
  assert.deepEqual(taskPatch("start_date", ""), { start_date: null });
  assert.equal(taskPatch("start_date", "soon"), null);
  assert.deepEqual(splitTags(" web, Urgent ,web,, urgent"), ["web", "Urgent"]);
  assert.deepEqual(taskPatch("tags", "a,  b"), { tags: "a, b" });
  assert.deepEqual(taskPatch("tags", ""), { tags: "" });
  assert.equal(taskPatch("tags", "x".repeat(41)), null);
});

test("a sales task keeps its date and only takes its own fields", async () => {
  const { salesPatch } = await import("./projects.ts");
  assert.equal(salesPatch("due_date", ""), null);
  assert.deepEqual(salesPatch("due_time", "09:30"), { due_time: "09:30" });
  assert.equal(salesPatch("due_time", "25:00"), null);
  assert.deepEqual(salesPatch("kind", "call"), { kind: "call" });
  assert.equal(salesPatch("assignee_id", ""), null);
  assert.equal(salesPatch("organization_id", "x"), null);
  assert.deepEqual(salesPatch("deal_id", ""), { deal_id: null });
  assert.equal(salesPatch("contact_id", "nope"), null);
});
