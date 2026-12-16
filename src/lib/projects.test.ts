import test from "node:test";
import assert from "node:assert/strict";
import { taskPatch } from "./projects.ts";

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
