"use client";
import Link from "next/link";
import { useDinner } from "./DinnerShell";
import { type PlanView, planAttentionLabel } from "@/lib/dinner/plans/model";

export function PlanAttention({ plans, error }: { plans: (PlanView & { roomName: string })[]; error: string }) {
  const { me } = useDinner();
  if (!me) return null;
  return (
    <section className="dinner-card dinner-stack">
      <h3>Your plans</h3>
      {error && <p role="status">{error}</p>}
      {plans.length === 100 && (
        <p className="dinner-note">
          Showing the 100 most recently updated active plans. Open a room for
          its full history.
        </p>
      )}
      {!plans.length && !error && (
        <p className="dinner-note">Create a plan in one of your rooms.</p>
      )}
      {plans.map((p) => (
        <Link
          key={p.id}
          className="dinner-inline-link"
          href={`/app/rooms/${p.roomId}?view=plan&plan=${p.id}`}
        >
          <strong>{p.title}</strong> · {p.roomName}
          <br />
          <span>{planAttentionLabel(p, me.id)}</span>
        </Link>
      ))}
    </section>
  );
}
