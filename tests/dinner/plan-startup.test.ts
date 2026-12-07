import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { PlanService } from "../../src/lib/dinner/plans/service";
import type { DinnerService } from "../../src/lib/dinner/service";

test("plan services share index readiness across repeated requests", async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri(), { monitorCommands: true });
  let commands = 0;
  client.on("commandStarted", event => {
    if (event.commandName === "createIndexes") commands++;
  });
  try {
    const db = client.db("plan-startup");
    const dinner = { memberRoom: async () => ({}) } as unknown as DinnerService;
    const actor = { id: "test", name: "Test", twitterSubject: null };
    for (let i = 0; i < 20; i++) await new PlanService(db, dinner).list(actor, "room");
    console.log(`Plan index commands for 20 requests: ${commands}`);
    assert.equal(commands, 1);
    const indexes = await db.collection("dinner-plans").indexes();
    assert.ok(indexes.some(index => index.name === "id_1" && index.unique));
  } finally {
    await client.close();
    await mongo.stop();
  }
});

test("unused plan services do no setup and concurrent retries share recovered indexes", async () => {
  let setups = 0;
  const db = { collection: () => ({ createIndexes: async () => {
    if (++setups === 1) throw new Error("Index setup failed");
  } }) } as unknown as import("mongodb").Db;
  const dinner = { memberRoom: async () => { throw new Error("Not a member"); } } as unknown as DinnerService;
  const actor = { id: "outsider", name: "Outsider", twitterSubject: null };
  const first = new PlanService(db, dinner);
  assert.equal(setups, 0);
  await assert.rejects(first.list(actor, "room"), /Index setup failed/);
  await Promise.all(Array.from({ length: 20 }, () =>
    assert.rejects(new PlanService(db, dinner).list(actor, "room"), /Not a member/)));
  assert.equal(setups, 2);
});
