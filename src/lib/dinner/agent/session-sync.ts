import type { z } from "zod";
import type { agentViewSchema } from "./model";
type View = z.infer<typeof agentViewSchema>;

/** A missing server anchor means clear/replacement; never merge an old history into it. */
export function mergePersonalHistory(current: View, next: View): View {
  if (next.historyMode !== "append") return next;
  const incoming = new Map(next.messages.map(message => [message.id, message]));
  const existing = new Set(current.messages.map(message => message.id));
  return {
    ...next,
    messages: [
      ...current.messages.map(message => incoming.get(message.id) ?? message),
      ...next.messages.filter(message => !existing.has(message.id)),
    ],
  };
}
