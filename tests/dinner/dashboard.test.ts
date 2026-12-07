import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DinnerService } from "../../src/lib/dinner/service";
import { MongoRoomStore } from "../../src/lib/dinner/mongo-store";
import { PlanService } from "../../src/lib/dinner/plans/service";
import { DinnerAgentService } from "../../src/lib/dinner/agent/service";
import { Attachments } from "../../src/lib/dinner/attachments";
import { handleDinner } from "../../src/lib/dinner/http";
import { dashboardSchema } from "../../src/lib/dinner/dashboard";

test("dashboard shares one authorized room read and isolates optional failures", async t => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri(), { monitorCommands: true });
  try {
    const db = client.db("dashboard");
    const service = new DinnerService(new MongoRoomStore(db));
    const plans = new PlanService(db, service);
    const agent = new DinnerAgentService(db, service);
    const actors = ["Owner", "Other"].map(name => ({ id: randomUUID(), name, twitterSubject: null }));
    for (const actor of actors) {
      const room = await service.create(actor, { clientId: randomUUID(), name: actor.name, purpose: "Test" });
      const plan = await plans.create(actor, room.id, { clientId: randomUUID(), title: actor.name,
        participantIds: [actor.id], timeZone: "UTC", location: "Cafe", budgetCents: 1000,
        slots: [{ localStart: "2030-01-04T19:00", localEnd: "2030-01-04T21:00" }], deadline: null });
      await plans.command(actor, room.id, plan.id, { clientId: randomUUID(), action: "publish", expectedRevision: plan.revision });
      await agent.remind(actor, { clientId: randomUUID(), roomId: room.id, text: actor.name, dueAt: "2030-01-03T19:00:00Z" });
    }
    let roomReads = 0, authChecks = 0;
    client.on("commandStarted", event => {
      if (event.command.aggregate === "dinner-rooms" || event.command.find === "dinner-rooms") roomReads++;
    });
    const request = (path: string) => handleDinner(new Request(`http://localhost/api/dinner/${path}`), path.split("/"), {
      enabled: true, actor: async () => { authChecks++; return actors[0]; }, service, plans, agent, attachments: new Attachments(db, service),
    });
    await Promise.all([request("rooms"), request("plans"), request("agent/reminders")]);
    assert.equal(authChecks, 3); assert.equal(roomReads, 2);
    authChecks = 0; roomReads = 0;
    const response = await request("dashboard");
    assert.equal(response.status, 200);
    const data = dashboardSchema.parse(await response.json());
    assert.equal(authChecks, 1); assert.equal(roomReads, 1);
    assert.deepEqual(data.rooms.rooms.map(r => r.name), ["Owner"]);
    assert.deepEqual(data.plans?.map(p => p.title), ["Owner"]);
    assert.deepEqual(data.reminders?.map(r => r.text), ["Owner"]);
    t.mock.method(plans, "attention", async () => { throw new Error("private backend detail"); });
    const partial = dashboardSchema.parse(await (await request("dashboard")).json());
    assert.equal(partial.plans, null);
    assert.equal(partial.rooms.rooms.length, 1);
    assert.equal(partial.reminders?.length, 1);
    assert.ok(!JSON.stringify(partial).includes("private backend detail"));
  } finally { await client.close(); await mongo.stop(); }
});
