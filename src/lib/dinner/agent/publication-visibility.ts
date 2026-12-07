import type { Db } from "mongodb";
import type { Proposal } from "./model";

const publicationKey = (roomId: string, sourceId: string, revision: string) =>
  JSON.stringify([roomId, sourceId, revision]);

/** Fresh membership + exact publication evidence, without fetching room history. */
export async function visibleSessionProposals(db: Db, userId: string, proposals: Proposal[]) {
  const published = proposals.filter(p => p.publication);
  if (!published.length) return proposals;
  const roomIds = [...new Set(published.map(p => p.roomId))];
  const sourceIds = [...new Set(published.map(p => p.publication!.sourceId))];
  const rooms = await db.collection("dinner-rooms").aggregate<{
    id: string;
    publications: { sourceId: string; revision: string }[];
  }>([
    { $match: { id: { $in: roomIds }, "members.userId": userId } },
    { $project: {
      _id: 0, id: 1,
      publications: { $map: {
        input: { $filter: {
          input: "$messages", as: "message",
          cond: { $and: [
            { $eq: ["$$message.kind", "tab"] },
            { $in: ["$$message.runId", sourceIds] },
          ] },
        } },
        as: "message",
        in: { sourceId: "$$message.runId", revision: "$$message.agentRevision" },
      } },
    } },
  ]).toArray();
  const visible = new Set(rooms.flatMap(room => room.publications.map(p =>
    publicationKey(room.id, p.sourceId, p.revision))));
  return proposals.filter(p => !p.publication || visible.has(
    publicationKey(p.roomId, p.publication.sourceId, p.publication.revision),
  ));
}
