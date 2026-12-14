import test from "node:test";
import assert from "node:assert/strict";
import { timedFetch } from "./timing.ts";

test("logs one line per call when TIMING_LOGS=1, nothing otherwise", async () => {
  const real = globalThis.fetch, log = console.log, lines: string[] = [];
  globalThis.fetch = (async () => new Response("ok")) as typeof fetch;
  console.log = (s: string) => { lines.push(s); };
  try {
    delete process.env.TIMING_LOGS;
    await timedFetch("https://x.test/rest/v1/tasks?select=id");
    assert.equal(lines.length, 0);
    process.env.TIMING_LOGS = "1";
    const res = await timedFetch("https://x.test/rest/v1/tasks?select=id", { method: "POST" });
    assert.equal(await res.text(), "ok");
    assert.match(lines[0], /^\[timing\] POST \/rest\/v1\/tasks\?select=id \d+ms$/);
  } finally { globalThis.fetch = real; console.log = log; delete process.env.TIMING_LOGS; }
});
