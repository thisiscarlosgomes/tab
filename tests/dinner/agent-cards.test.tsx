import "./dom";
import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { render, screen, cleanup } from "@testing-library/react";
import { DinnerContext } from "../../src/components/dinner/DinnerShell";
import { AgentCards } from "../../src/components/dinner/AgentCards";
import type { Proposal } from "../../src/lib/dinner/agent/model";

test("private saved bill proposals link to current details without presenting stale ledger facts", () => {
  const id = randomUUID();
  const proposal: Proposal = {
    id, userId: id, roomId: randomUUID(), runKey: id, visibility: "personal",
    members: [{ userId: id, name: "Owner" }], createdAt: new Date().toISOString(),
    fields: { description: "Old bill name", payerId: id, totalCents: 1000, shares: [{ userId: id, cents: 1000 }] },
    appliedExpenseId: randomUUID(),
  };
  const api = async (): Promise<never> => { throw new Error("No additional read is needed"); };
  const view = (p: Proposal) => <DinnerContext.Provider value={{ api, me: { id, name: "Owner" }, image: async () => new Blob() }}><AgentCards proposals={[p]} refresh={async () => {}} /></DinnerContext.Provider>;
  try {
    const rendered = render(view(proposal));
    assert.equal(screen.getByRole("link", { name: "View current details in Money ↗" }).getAttribute("href"), `/app/rooms/${proposal.roomId}?view=money`);
    assert.ok(screen.getByText(/Bill saved from “Old bill name”/));
    assert.equal(screen.queryByText("Draft"), null);
    assert.equal(screen.queryByRole("heading"), null);
    assert.equal(screen.queryByText("$10.00"), null);
    rendered.rerender(view({ ...proposal, appliedExpenseId: null }));
    assert.ok(screen.getByRole("heading", { name: "Old bill name · $10.00" }));
    assert.ok(screen.getByRole("button", { name: "Save editable draft" }));
  } finally { cleanup(); }
});
