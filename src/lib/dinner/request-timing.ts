/** Request-local diagnostics. Durations contain no identity or request content. */
export function createRequestTiming(
  now: () => number = () => performance.now(),
  reportSlow?: (durations: Record<string, number>) => void,
) {
  const started = now();
  const durations = new Map<string, number>();
  return {
    async measure<T>(name: "services" | "auth" | "identity", run: () => Promise<T>): Promise<T> {
      const before = now();
      try {
        return await run();
      } finally {
        durations.set(name, (durations.get(name) ?? 0) + now() - before);
      }
    },
    finish(response: Response): Response {
      // For streamed replies this ends at response creation, not generation completion.
      durations.set("response", now() - started);
      if ((durations.get("response") ?? 0) >= 1000)
        reportSlow?.(Object.fromEntries([...durations].map(([name, value]) => [name, Math.round(value)])));
      response.headers.append("Server-Timing", [...durations]
        .map(([name, duration]) => `${name};dur=${Math.max(0, duration).toFixed(1)}`)
        .join(", "));
      return response;
    },
  };
}
