import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DinnerAgentService } from "../../src/lib/dinner/agent/service";
import { DinnerService } from "../../src/lib/dinner/service";
import { MongoRoomStore } from "../../src/lib/dinner/mongo-store";

test("reminder-only startup avoids agent indexes while retaining isolation and retries", async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri(), { monitorCommands: true });
  try {
    const db = client.db("reminder-startup");
    const dinner = new DinnerService(new MongoRoomStore(db));
    const actor = { id: randomUUID(), name: "Owner", twitterSubject: null };
    const other = { ...actor, id: randomUUID() };
    const room = await dinner.create(actor, { clientId: randomUUID(), name: "Test", purpose: "Test" });
    const indexes: string[] = [];
    client.on("commandStarted", event => {
      if (event.commandName === "createIndexes") indexes.push(event.command.createIndexes);
    });
    const agent = new DinnerAgentService(db, dinner);
    await Promise.all(Array.from({ length: 10 }, () => agent.reminders(actor)));
    assert.deepEqual(indexes, ["dinner-reminders"]);
    const input = { clientId: randomUUID(), roomId: room.id, text: "Test reminder", dueAt: "2035-01-01T12:00:00Z" };
    const reminder = await agent.remind(actor, input);
    assert.equal((await agent.remind(actor, input)).id, reminder.id);
    assert.equal((await agent.reminders(other)).length, 0);
    await assert.rejects(agent.dismiss(other, reminder.id), /Reminder not found/);
    await agent.dismiss(actor, reminder.id);
    assert.equal((await agent.reminders(actor)).length, 0);
    assert.deepEqual(indexes, ["dinner-reminders"]);
    await agent.session(actor);
    assert.equal(indexes.filter(name => name === "dinner-reminders").length, 1);
    assert.ok(indexes.includes("dinner-agent-sessions"));
  } finally { await client.close(); await mongo.stop(); }
});
