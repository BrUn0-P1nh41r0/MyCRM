import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, enterTasks, staleTasks, type Automation, type AutoDeal } from "./automations.ts";

const enter: Automation = { id: "a1", trigger: "enter", stage: "proposal_sent", days: 3, title: "Follow up" };
const stale: Automation = { id: "a2", trigger: "stale", stage: "lead", days: 7, title: "Wake up lead" };
const deal = (id: string, stage: AutoDeal["stage"], at: string): AutoDeal => ({ id, title: id, stage, stage_changed_at: at, contact_id: null });

test("addDays crosses month and year ends", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2026-12-10", 0), "2026-12-10");
});

test("enter automation only matches its stage and sets the due date", () => {
  const t = enterTasks([enter, stale], deal("D", "proposal_sent", "2026-12-10T10:00:00Z"), "2026-12-10");
  assert.equal(t.length, 1);
  assert.equal(t[0].due_date, "2026-12-13");
  assert.equal(t[0].title, "Follow up: D");
  assert.equal(enterTasks([enter], deal("D", "lead", "2026-12-10T10:00:00Z"), "2026-12-10").length, 0);
});

test("stale automation fires from the Nth day, only in its stage, with a stable key", () => {
  const deals = [deal("old", "lead", "2026-12-01T10:00:00Z"), deal("new", "lead", "2026-12-05T10:00:00Z"), deal("other", "contacted", "2026-11-01T10:00:00Z")];
  const t = staleTasks([stale, enter], deals, "2026-12-10");
  assert.deepEqual(t.map((x) => x.deal_id), ["old"]);
  assert.equal(t[0].due_date, "2026-12-10");
  assert.equal(t[0].auto_key, "a2:old:2026-12-01T10:00:00Z");
  assert.equal(staleTasks([stale], deals, "2026-12-12").length, 2);
});
