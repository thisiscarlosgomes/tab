import type { AgentContext } from "./capabilities";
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
  let activeCapabilities = 0;
  let capabilityStarted = 0;
  let capabilityWall = 0;
  let capabilityCalls = 0;
  const durations: Record<string, number> = {};
  const flush = (at: number) => {
    durations[current] = (durations[current] ?? 0) + Math.max(0, at - since);
    since = at;
  };
  return {
    async capability<T>(run: () => Promise<T>): Promise<T> {
      if (finished) return run();
      capabilityCalls++;
      if (activeCapabilities++ === 0) capabilityStarted = now();
      try { return await run(); }
      finally {
        if (--activeCapabilities === 0) capabilityWall += Math.max(0, now() - capabilityStarted);
      }
    },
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
      if (capabilityCalls) {
        durations.capabilityCalls = capabilityCalls;
        durations.capabilityWall = capabilityWall + (activeCapabilities ? Math.max(0, at - capabilityStarted) : 0);
        durations.generationOther = Math.max(0, (durations.generationWithTools ?? 0) - durations.capabilityWall);
      }
      // Observability must never turn a saved reply into an apparent failure.
      try { report(Object.fromEntries(Object.entries(durations).map(([key, value]) => [key, Math.round(value)])), outcome); } catch {}
    },
  };
}
export type AgentTiming = ReturnType<typeof createAgentTiming>;

/** Wrap only the runner's application capabilities; preserve its text delivery callback. */
export function timeAgentCapabilities(context: AgentContext, timing: AgentTiming): AgentContext {
  return Object.fromEntries(Object.entries(context).map(([key, value]) => [key,
    typeof value === "function" && key !== "onDelta"
      ? (...args: unknown[]) => timing.capability(() => Reflect.apply(value, context, args))
      : value,
  ])) as AgentContext;
}
