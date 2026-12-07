import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoClient, type CommandStartedEvent } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { actorForProfile } from "../../src/lib/dinner/mongo-store";

test("concurrent identities stay isolated and warm authentication uses one database command", async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri(), { monitorCommands: true });
  try {
    const db = client.db("identity-round-trips");
    const profile = { privyId: "did:privy:alice", name: "Alice", twitterSubject: "1001" };
    const actors = await Promise.all(Array.from({ length: 20 }, () => actorForProfile(db, profile)));
    assert.equal(new Set(actors.map((actor) => actor.id)).size, 1);
    assert.equal(await db.collection("dinner-users").countDocuments(), 1);
    const commands: string[] = [];
    const record = (event: CommandStartedEvent) => { commands.push(event.commandName); };
    client.on("commandStarted", record);
    const updated = await actorForProfile(db, { ...profile, name: "Renamed", twitterSubject: null });
    client.off("commandStarted", record);
    assert.equal(commands.length, 1, `Authentication commands: ${commands.join(", ")}`);
    assert.deepEqual(updated, { id: actors[0].id, name: "Renamed", twitterSubject: null });
    const saved = await db.collection("dinner-users").findOne({ privyId: profile.privyId });
    assert.equal(saved?.name, "Renamed");
    assert.equal(saved?.twitterSubject, null);
    const other = await actorForProfile(db, { ...profile, privyId: "did:privy:bob" });
    assert.notEqual(other.id, updated.id);
  } finally {
    await client.close();
    await mongo.stop();
  }
});
