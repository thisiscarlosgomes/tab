import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DinnerAgentService } from "../../src/lib/dinner/agent/service";
import { DinnerService } from "../../src/lib/dinner/service";
import { MongoRoomStore } from "../../src/lib/dinner/mongo-store";

test("private proposal queries examine only the owner's bounded results", async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri());
  try {
    const db = client.db("proposal-query-cost");
    const agent = new DinnerAgentService(db, new DinnerService(new MongoRoomStore(db)));
    const actor = { id: "owner", name: "Owner", twitterSubject: null };
    await agent.session(actor);
    for (const name of ["dinner-agent-proposals", "dinner-agent-plan-proposals"]) {
      const collection = db.collection(name);
      await collection.insertMany(Array.from({ length: 2020 }, (_, i) => ({
        runKey: `run-${i}`, userId: i < 20 ? actor.id : "other",
        createdAt: new Date(1700000000000 + i).toISOString(),
      })));
      const stats = await collection.find({ userId: actor.id }).sort({ createdAt: -1 }).limit(50).explain("executionStats");
      console.log(`${name}: ${stats.executionStats.totalDocsExamined} examined for ${stats.executionStats.nReturned} returned`);
      assert.equal(stats.executionStats.nReturned, 20);
      assert.ok(stats.executionStats.totalDocsExamined <= 20);
    }
    const session = await agent.session(actor);
    assert.equal(session.proposals.length, 20);
    assert.equal(session.planProposals.length, 20);
    assert.ok([...session.proposals, ...session.planProposals].every(p => p.userId === actor.id));
  } finally {
    await client.close();
    await mongo.stop();
  }
});
