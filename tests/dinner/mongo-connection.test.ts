import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  getMongoConnection,
  type MongoConnectionCache,
} from "../../src/lib/mongo-connection";

test("Mongo reconnects after initial network failure instead of poisoning every later request", async () => {
  const mongo = await MongoMemoryServer.create();
  const uri = mongo.getUri();
  const cache: MongoConnectionCache = {};
  try {
    await mongo.stop({ doCleanup: false });
    const options = { serverSelectionTimeoutMS: 300, connectTimeoutMS: 200 };
    const initialize = async () => {};
    const failed = getMongoConnection(cache, uri, initialize, options);
    assert.equal(getMongoConnection(cache, uri, initialize, options), failed);
    await assert.rejects(failed);
    await mongo.start(true);
    const recovered = getMongoConnection(cache, uri, initialize, options);
    assert.notEqual(recovered, failed);
    assert.equal(
      getMongoConnection(cache, uri, initialize, options),
      recovered,
    );
    const client = await recovered;
    assert.equal((await client.db().command({ ping: 1 })).ok, 1);
    assert.equal(
      await getMongoConnection(cache, uri, initialize, options),
      client,
    );
  } finally {
    await cache.promise?.then(
      (c) => c.close(),
      () => undefined,
    );
    await mongo.stop();
  }
});

test("failed index initialization is retryable and the next request initializes successfully", async () => {
  const mongo = await MongoMemoryServer.create();
  const cache: MongoConnectionCache = {};
  let attempts = 0;
  const initialize = async (client: import("mongodb").MongoClient) => {
    if (++attempts === 1) throw new Error("Temporary initialization failure");
    await client
      .db()
      .collection("retry-fixture")
      .createIndex({ id: 1 }, { unique: true });
  };
  try {
    await assert.rejects(
      getMongoConnection(cache, mongo.getUri(), initialize),
      /Temporary initialization failure/,
    );
    const client = await getMongoConnection(cache, mongo.getUri(), initialize);
    assert.equal(attempts, 2);
    assert.ok(
      (await client.db().collection("retry-fixture").indexes()).some(
        (i) => i.name === "id_1",
      ),
    );
  } finally {
    await cache.promise?.then(
      (c) => c.close(),
      () => undefined,
    );
    await mongo.stop();
  }
});

test("room store reuses successful index setup and retries failed setup", async () => {
  const { MongoRoomStore } = await import("../../src/lib/dinner/mongo-store");
  let setups = 0;
  const collection = {
    createIndexes: async () => {
      if (++setups === 1) throw new Error("Temporary index failure");
    },
    findOne: async () => null,
  };
  const db = {
    collection: () => collection,
  } as unknown as import("mongodb").Db;
  const store = new MongoRoomStore(db);
  await assert.rejects(store.get("fixture"), /Temporary index failure/);
  await Promise.all([store.get("fixture"), store.get("fixture")]);
  await store.get("fixture");
  assert.equal(setups, 2);
});

test("shared app connection creates no legacy collections and room indexes remain enforced", async () => {
  const mongo = await MongoMemoryServer.create();
  const previous = process.env.MONGODB_URI;
  process.env.MONGODB_URI = mongo.getUri();
  let client: import("mongodb").MongoClient | undefined;
  try {
    const { default: connection } = await import("../../src/lib/mongodb");
    client = await connection;
    const db = client.db();
    assert.deepEqual(await db.listCollections().toArray(), []);
    const { MongoRoomStore } = await import("../../src/lib/dinner/mongo-store");
    await new MongoRoomStore(db).get("missing-room");
    const indexes = await db.collection("dinner-rooms").indexes();
    assert.ok(indexes.some(index => index.name === "id_1" && index.unique));
    assert.deepEqual((await db.listCollections().toArray()).map(row => row.name), ["dinner-rooms"]);
  } finally {
    await client?.close();
    await mongo.stop();
    if (previous === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous;
  }
});
