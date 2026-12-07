import { Collection, Db, MongoServerError } from "mongodb";
import { Actor, DinnerError, Room } from "./model";
import { RoomStore } from "./service";
import { randomUUID } from "node:crypto";

export class MongoRoomStore implements RoomStore {
  private rooms: Collection<Room>;
  private readiness?: Promise<unknown>;
  constructor(db: Db) {
    this.rooms = db.collection<Room>("dinner-rooms");
  }
  private get ready() {
    return (this.readiness ??= this.rooms
      .createIndexes([
        { key: { id: 1 }, unique: true },
        { key: { ownerId: 1, creationId: 1 }, unique: true },
        { key: { "members.userId": 1 } },
        { key: { "removals.userId": 1 } },
        { key: { "invitations.tokenHash": 1 } },
        { key: { "invitations.targetSubject": 1 } },
      ])
      .catch((error) => {
        this.readiness = undefined;
        throw error;
      }));
  }
  async insert(room: Room): Promise<Room> {
    await this.ready;
    try {
      await this.rooms.insertOne({ ...room });
      return room;
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000)
        throw error;
      const existing = await this.rooms.findOne({
        ownerId: room.ownerId,
        creationId: room.creationId,
      });
      if (
        !existing ||
        existing.name !== room.name ||
        existing.purpose !== room.purpose
      )
        throw new DinnerError(
          409,
          "Retry ID already used for a different room",
        );
      return existing;
    }
  }
  async get(id: string) {
    await this.ready;
    return this.rooms.findOne({ id }, { projection: { _id: 0 } });
  }
  async byToken(hash: string) {
    await this.ready;
    return this.rooms.findOne(
      { "invitations.tokenHash": hash },
      { projection: { _id: 0 } },
    );
  }
  async list(userId: string, subject: string | null, mode?: "summary" | "financial") {
    await this.ready;
    const match = { $or: [
      { "members.userId": userId },
      { "removals.userId": userId },
      ...(subject ? [{ "invitations.targetSubject": subject }] : []),
    ] };
    // Compute chat badges in Mongo; dashboards and money views never need history.
    return this.rooms.aggregate<Room & { unread?: number; lastMessage?: string | null }>([
      { $match: match }, { $sort: { createdAt: -1 } }, { $limit: 100 },
      ...(mode === "summary" ? [{ $set: {
        unread: { $let: {
          vars: { member: { $arrayElemAt: [{ $filter: { input: "$members", as: "m", cond: { $eq: ["$$m.userId", userId] } } }, 0] } },
          in: { $size: { $filter: { input: "$messages", as: "m", cond: { $and: [
            { $gt: ["$$m.seq", { $ifNull: ["$$member.readSeq", 0] }] },
            { $ne: ["$$m.authorId", userId] },
          ] } } } },
        } },
        lastMessage: { $ifNull: [{ $arrayElemAt: ["$messages.text", -1] }, null] },
      } }] : []),
      ...(mode ? [{ $set: { messages: [] } }] : []),
      { $project: { _id: 0 } },
    ]).toArray();
  }
  async compareAndSwap(room: Room, revision: number) {
    await this.ready;
    return (
      (await this.rooms.replaceOne({ id: room.id, revision }, room))
        .matchedCount === 1
    );
  }
}
export type VerifiedProfile = {
  privyId: string;
  name: string;
  twitterSubject: string | null;
};
const userIndexes = new WeakMap<Db, Promise<unknown>>();
export async function actorForProfile(
  db: Db,
  profile: VerifiedProfile,
): Promise<Actor> {
  const users = db.collection<{
    id: string;
    privyId: string;
    name: string;
    twitterSubject: string | null;
  }>("dinner-users");
  let indexes = userIndexes.get(db);
  if (!indexes) {
    indexes = users
      .createIndex({ privyId: 1 }, { unique: true })
      .catch((error) => {
        userIndexes.delete(db);
        throw error;
      });
    userIndexes.set(db, indexes);
  }
  await indexes;
  let user;
  try {
    user = await users.findOneAndUpdate(
      { privyId: profile.privyId },
      {
        $setOnInsert: { id: randomUUID(), privyId: profile.privyId },
        $set: { name: profile.name, twitterSubject: profile.twitterSubject },
      },
      { upsert: true, returnDocument: "after" },
    );
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000)
      throw error;
    // A concurrent first login may have inserted this identity first.
    user = await users.findOne({ privyId: profile.privyId });
  }
  if (!user) throw new DinnerError(503, "Could not load your room identity");
  return {
    id: user.id,
    name: profile.name,
    twitterSubject: profile.twitterSubject,
  };
}
