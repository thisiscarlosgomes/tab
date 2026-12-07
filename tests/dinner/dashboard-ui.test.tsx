import { Home } from "../../src/components/dinner/Home";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import "./dom";
import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { DinnerContext } from "../../src/components/dinner/DinnerShell";
import type { z } from "zod";

test("Today uses one dashboard request and refreshes it after dismissing a reminder", async () => {
  const userId = randomUUID();
  const reminder = { id: randomUUID(), clientId: randomUUID(), userId, roomId: randomUUID(), text: "Dashboard reminder", dueAt: "2030-01-01T00:00:00Z", createdAt: new Date().toISOString(), dismissed: false };
  const calls: string[] = [];
  let dismissed = false;
  const api = async <T,>(path: string, init: RequestInit, schema: z.ZodType<T>): Promise<T> => {
    calls.push(path);
    if (path === "/dashboard") return schema.parse({ rooms: { rooms: [], invites: [] }, plans: null, reminders: dismissed ? [] : [reminder] });
    if (path === `/agent/reminders/${reminder.id}` && init.method === "DELETE") {
      dismissed = true;
      return schema.parse({ ...reminder, dismissed: true });
    }
    throw new Error(`Unexpected separate dashboard request: ${path}`);
  };
  const router = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} } satisfies AppRouterInstance;
  try {
    render(<AppRouterContext.Provider value={router}><DinnerContext.Provider value={{ api, me: { id: userId, name: "Owner" }, image: async () => new Blob() }}><Home /></DinnerContext.Provider></AppRouterContext.Provider>);
    await screen.findByText("Dashboard reminder", { exact: false });
    assert.ok(screen.getByText("Plans could not refresh. Open your room to check."));
    assert.ok(screen.getByRole("heading", { name: "Your rooms" }));
    assert.deepEqual(calls, ["/dashboard"]);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss reminder" }));
    await waitFor(() => assert.ok(!screen.queryByText("Dashboard reminder", { exact: false })));
    assert.deepEqual(calls, ["/dashboard", `/agent/reminders/${reminder.id}`, "/dashboard"]);
  } finally { cleanup(); }
});
