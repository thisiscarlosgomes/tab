/** Chat is plain text; preserve link destinations without Markdown decoration. */
export function plainAssistantText(text: string) {
  return text
    .replace(/\[([^\]]+)\]\(([^\s)]+)\)/g, "$2")
    .replace(/https?:\/\/app\/rooms\//g, "/app/rooms/")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^\s{0,3}(?:#{1,6}\s+|[-*]\s+|\d+\.\s+)/gm, "")
    .replace(/\n+/g, " ")
    .trim();
}

/** A token-limited generation is partial; never present its unfinished tail as complete. */
export function finishAssistantText(text: string, incomplete = false) {
  const plain = plainAssistantText(text);
  if (!incomplete) return plain;
  const endings = [...plain.matchAll(/[.!?]["”’']?(?=\s|$)/g)];
  const last = endings.at(-1);
  const complete = last ? plain.slice(0, last.index! + last[0].length) : "";
  return [complete, "There’s more to cover. Ask me to continue."].filter(Boolean).join(" ");
}
