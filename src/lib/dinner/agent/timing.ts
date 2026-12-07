type Phase = "context" | "routing" | "preparation" | "generationWithTools" | "persistence";
/** One reply attempt. No content, identifiers, tool arguments, or errors are recorded. */
export function createAgentTiming(
  report: (durations: Record<string, number>, outcome: "returned" | "failed") => void,
  now: () => number = () => performance.now(),
) {
  const start = now();
  let since = start;
  let current: Phase = "context";
  let finished = false;
  const durations: Record<string, number> = {};
  const flush = (at: number) => {
    durations[current] = (durations[current] ?? 0) + Math.max(0, at - since);
    since = at;
  };
  return {
    phase(next: Phase) {
      if (finished) return;
      flush(now());
      current = next;
    },
    firstDelta() {
      if (!finished && durations.firstDelta === undefined)
        durations.firstDelta = Math.max(0, now() - start);
    },
    finish(outcome: "returned" | "failed") {
      if (finished) return;
      finished = true;
      const at = now();
      flush(at);
      durations.total = Math.max(0, at - start);
      // Observability must never turn a saved reply into an apparent failure.
      try { report(Object.fromEntries(Object.entries(durations).map(([key, value]) => [key, Math.round(value)])), outcome); } catch {}
    },
  };
}
export type AgentTiming = ReturnType<typeof createAgentTiming>;
