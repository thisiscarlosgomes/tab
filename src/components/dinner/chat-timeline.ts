import type { PlanProposal } from "@/lib/dinner/agent/plan-proposals";
import type { Proposal } from "@/lib/dinner/agent/model";

/** Creation timestamps keep historical and pending-workflow cards in place. */
export function chatTimeline<M extends { id: string; createdAt: string }>(
  messages: M[],
  proposals: Proposal[],
  plans: PlanProposal[] = [],
) {
  return [
    ...messages.map((message, index) => ({
      kind: "message" as const,
      message,
      index,
      id: message.id,
      createdAt: message.createdAt,
    })),
    ...proposals.map((proposal) => ({
      kind: "proposal" as const,
      proposal,
      id: proposal.id,
      createdAt: proposal.createdAt,
    })),
    ...plans.map((proposal) => ({
      kind: "plan-proposal" as const,
      proposal,
      id: proposal.id,
      createdAt: proposal.createdAt,
    })),
  ].sort(
    (a, b) =>
      Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
      (a.kind === "message"
        ? b.kind === "message" ? 0 : -1
        : b.kind === "message" ? 1 : a.id.localeCompare(b.id)),
  );
}
