import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DinnerAgentService } from "../../src/lib/dinner/agent/service";
import { DinnerService } from "../../src/lib/dinner/service";
import { MongoRoomStore } from "../../src/lib/dinner/mongo-store";

test("chat refresh batches publication checks without exposing inaccessible or stale proposals", async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri(), { monitorCommands: true });
  try {
    const db = client.db("publication-refresh");
    const agent = new DinnerAgentService(db, new DinnerService(new MongoRoomStore(db)));
    const actor = { id: "owner", name: "Owner", twitterSubject: null };
    await agent.session(actor);
    await db.collection("dinner-rooms").insertMany(Array.from({ length: 21 }, (_, i) => ({
      id: `room-${i}`, ownerId: actor.id, creationId: `creation-${i}`, members: [{ userId: i === 20 ? "other" : actor.id }],
      messages: [
        ...Array.from({ length: 100 }, () => ({ kind: "member", text: "private unrelated history ".repeat(80) })),
        { kind: "tab", runId: `source-${i}`, agentRevision: "current" },
        { kind: "member", runId: `source-${i}`, agentRevision: "forged" },
      ],
    })));
    const proposals = Array.from({ length: 22 }, (_, i) => ({
      id: `proposal-${i}`, runKey: `run-${i}`, userId: actor.id, roomId: `room-${i}`,
      createdAt: new Date(1700000000000 + i).toISOString(),
      publication: { sourceId: `source-${i}`, revision: "current" },
    }));
    await db.collection("dinner-agent-proposals").insertMany([
      ...proposals,
      { ...proposals[0], id: "stale", runKey: "stale", publication: { sourceId: "source-0", revision: "old" } },
      { ...proposals[0], id: "forged", runKey: "forged", publication: { sourceId: "source-0", revision: "forged" } },
      { ...proposals[0], id: "cross-room", runKey: "cross-room", publication: { sourceId: "source-1", revision: "current" } },
      { ...proposals[0], id: "foreign-owner", runKey: "foreign-owner", userId: "other" },
    ]);
    let reads = 0;
    const ids = new Set<number>();
    let bytes = 0;
    client.on("commandStarted", event => {
      if (event.command.find === "dinner-rooms" || event.command.aggregate === "dinner-rooms") {
        reads++; ids.add(event.requestId);
      }
    });
    client.on("commandSucceeded", event => {
      if (ids.delete(event.requestId)) bytes += Buffer.byteLength(JSON.stringify(event.reply));
    });
    const session = await agent.session(actor);
    assert.deepEqual(session.proposals.map(p => p.id).sort(), proposals.slice(0, 20).map(p => p.id).sort());
    console.log(`Publication checks: ${reads} room reads, ${bytes} response bytes`);
    assert.equal(reads, 1);
    assert.ok(bytes < 10_000);
    await db.collection("dinner-rooms").updateOne({ id: "room-0" }, { $set: { members: [] } });
    assert.ok(!(await agent.session(actor)).proposals.some(p => p.id === "proposal-0"));
  } finally {
    await client.close();
    await mongo.stop();
  }
});
