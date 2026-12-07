// Stable for this test-server run, always safely beyond today in every time zone.
export const scenarioDate = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
