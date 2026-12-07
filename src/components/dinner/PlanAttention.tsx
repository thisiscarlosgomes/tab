"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useDinner } from "./DinnerShell";
import { type PlanView, planSchema, planAttentionLabel } from "@/lib/dinner/plans/model";

export function PlanAttention() {
  const { api, me } = useDinner();
  const [plans, setPlans] = useState<(PlanView & { roomName: string })[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const result = await api(
          "/plans",
          {},
          z.array(planSchema.extend({ roomName: z.string() })),
        );
        if (active) {
          setPlans(result);
          setError("");
        }
      } catch {
        if (active)
          setError("Plans could not refresh. Open your room to check.");
      }
    };
    void sync();
    const timer = setInterval(() => void sync(), 10_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [api]);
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
