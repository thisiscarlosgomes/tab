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


test("overlapping capabilities count wall time once and include failures", async () => {
  let clock = 0;
  let report: Record<string, number> = {};
  const timing = createAgentTiming(value => { report = value; }, () => clock);
  timing.phase("generationWithTools");
  let release!: () => void;
  const first = timing.capability(() => new Promise<void>(resolve => { release = resolve; }));
  clock = 10;
  await assert.rejects(timing.capability(async () => { clock = 30; throw new Error("private error"); }));
  clock = 40; release(); await first;
  clock = 100; timing.phase("persistence");
  clock = 110; timing.finish("returned");
  assert.equal(report.capabilityCalls, 2);
  assert.equal(report.capabilityWall, 40);
  assert.equal(report.generationOther, 60);
  assert.equal(report.total, 110);
});
