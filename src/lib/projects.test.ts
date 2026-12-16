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
