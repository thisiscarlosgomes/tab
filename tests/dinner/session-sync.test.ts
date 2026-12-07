import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DinnerAgentService } from "../../src/lib/dinner/agent/service";
import { DinnerService } from "../../src/lib/dinner/service";
import { MongoRoomStore } from "../../src/lib/dinner/mongo-store";
import { agentViewSchema, type Turn } from "../../src/lib/dinner/agent/model";
import { mergePersonalHistory } from "../../src/lib/dinner/agent/session-sync";

const turn = (text: string): Turn => ({ id: randomUUID(), clientId: randomUUID(), role: "user", text, createdAt: new Date().toISOString(), replyTo: null });

test("incremental history is bounded, owner scoped and resets after clear or a missing anchor", async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri());
  try {
    const db = client.db("session-deltas");
    const service = new DinnerAgentService(db, new DinnerService(new MongoRoomStore(db)));
    const actor = { id: randomUUID(), name: "Owner", twitterSubject: null };
    const foreign = turn("Private other-owner secret");
    const messages = Array.from({ length: 300 }, () => turn("History ".repeat(250)));
    const sessions = db.collection<{ userId: string; messages: Turn[] }>("dinner-agent-sessions");
    await sessions.insertMany([{ userId: actor.id, messages }, { userId: "other", messages: [foreign] }]);
    const initial = agentViewSchema.parse(await service.session(actor));
    const latest = turn("New message");
    await sessions.updateOne({ userId: actor.id }, { $push: { messages: latest } });
    const delta = agentViewSchema.parse(await service.session(actor, messages.at(-1)!.id));
    assert.equal(delta.historyMode, "append");
    assert.deepEqual(delta.messages, [latest]);
    assert.equal(mergePersonalHistory(initial, delta).messages.length, 301);
    const fullBytes = Buffer.byteLength(JSON.stringify(initial));
    const deltaBytes = Buffer.byteLength(JSON.stringify(delta));
    console.log(`Session payload: full=${fullBytes}B delta=${deltaBytes}B`);
    assert.ok(fullBytes > deltaBytes * 100);
    assert.deepEqual((await service.session(actor, latest.id)).messages, []);
    const foreignCursor = agentViewSchema.parse(await service.session(actor, foreign.id));
    assert.equal(foreignCursor.historyMode, "replace");
    assert.equal(foreignCursor.messages.length, 301);
    assert.ok(!JSON.stringify(foreignCursor).includes(foreign.text));
    await service.clearPersonalChat(actor);
    const cleared = agentViewSchema.parse(await service.session(actor, latest.id));
    assert.equal(cleared.historyMode, "replace");
    assert.deepEqual(mergePersonalHistory(initial, cleared).messages, []);
    const newMessage = await service.personalSend(actor, { clientId: randomUUID(), text: "After clear" });
    const restarted = agentViewSchema.parse(await service.session(actor, latest.id));
    assert.equal(restarted.historyMode, "replace");
    assert.deepEqual(restarted.messages, [newMessage]);
  } finally { await client.close(); await mongo.stop(); }
});

test("delta merge reconciles optimistic messages and replaces current proposal lists", () => {
  const first = turn("first"), optimistic = turn("second"), reply = { ...turn("reply"), role: "assistant" as const };
  const current = { messages: [first, optimistic], proposals: [], planProposals: [] };
  const delta = { messages: [optimistic, reply], proposals: [], planProposals: [], historyMode: "append" as const };
  assert.deepEqual(mergePersonalHistory(current, delta).messages, [first, optimistic, reply]);
  assert.deepEqual(mergePersonalHistory(current, { ...delta, historyMode: "replace" }).messages, [optimistic, reply]);
});
