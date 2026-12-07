import assert from "node:assert/strict";
import { test } from "node:test";
import { createAgentTiming } from "../../src/lib/dinner/agent/timing";

test("reply timing counts complete streaming work, first delta once, and isolates attempts", () => {
  let clock = 0;
  const reports: unknown[] = [];
  const timing = createAgentTiming((durations, outcome) => reports.push({ durations, outcome }), () => clock);
  clock = 10; timing.phase("routing");
  clock = 30; timing.phase("preparation");
  clock = 40; timing.phase("generationWithTools");
  clock = 70; timing.firstDelta();
  clock = 90; timing.firstDelta();
  clock = 110; timing.phase("persistence");
  clock = 120; timing.finish("returned");
  timing.finish("failed");
  assert.deepEqual(reports, [{ durations: { context: 10, routing: 20, preparation: 10,
    generationWithTools: 70, firstDelta: 70, persistence: 10, total: 120 }, outcome: "returned" }]);
  const failures: unknown[] = [];
  const other = createAgentTiming((durations, outcome) => failures.push({ durations, outcome }), () => clock);
  clock = 125; other.finish("failed");
  assert.deepEqual(failures[0], { durations: { context: 5, total: 5 }, outcome: "failed" });
});

test("diagnostics failure cannot change reply success", () => {
  const timing = createAgentTiming(() => { throw new Error("logging unavailable"); });
  assert.doesNotThrow(() => timing.finish("returned"));
});
