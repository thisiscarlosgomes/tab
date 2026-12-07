import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequestTiming } from "../../src/lib/dinner/request-timing";

test("timings isolate requests, include failed work and preserve error responses", async () => {
  let clock = 0;
  const timing = createRequestTiming(() => clock);
  await timing.measure("services", async () => { clock += 12; });
  await assert.rejects(timing.measure("auth", async () => {
    clock += 8;
    throw new Error("private credential must not appear in headers");
  }));
  const response = timing.finish(Response.json({ error: "Sign in" }, {
    status: 401, headers: { "Cache-Control": "private, no-store", Vary: "Authorization" },
  }));
  assert.equal(response.headers.get("Server-Timing"), "services;dur=12.0, auth;dur=8.0, response;dur=20.0");
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(response.headers.get("Vary"), "Authorization");
  assert.deepEqual(await response.json(), { error: "Sign in" });
  assert.equal(createRequestTiming(() => clock).finish(new Response()).headers.get("Server-Timing"), "response;dur=0.0");
});

test("response timing leaves a pending stream unread and delivers later chunks unchanged", async () => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start(value) { controller = value; } });
  const original = new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } });
  const response = createRequestTiming().finish(original);
  assert.equal(response, original);
  assert.equal(response.bodyUsed, false);
  assert.equal(response.headers.get("Content-Type"), "application/x-ndjson");
  controller.enqueue(new TextEncoder().encode('{"type":"delta","text":"hello"}\n'));
  controller.close();
  assert.equal(await response.text(), '{"type":"delta","text":"hello"}\n');
});

 test("only slow responses report numeric phase durations", async () => {
  let clock = 0;
  const reports: Record<string, number>[] = [];
  const timing = createRequestTiming(() => clock, (value) => reports.push(value));
  await timing.measure("identity", async () => { clock = 1200; });
  timing.finish(new Response());
  createRequestTiming(() => clock, (value) => reports.push(value)).finish(new Response());
  assert.deepEqual(reports, [{ identity: 1200, response: 1200 }]);
});
