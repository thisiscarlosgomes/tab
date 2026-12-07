import type { Actor } from "./model";
import type { DinnerService } from "./service";
import type { PlanService } from "./plans/service";
import type { DinnerAgentService } from "./agent/service";

export async function loadDashboard(actor: Actor, service: DinnerService, plans: PlanService, agent: DinnerAgentService) {
  // One authorized room snapshot per request, never a cross-request identity cache.
  const rooms = service.list(actor);
  const [roomResult, planResult, reminderResult] = await Promise.allSettled([
    rooms,
    rooms.then(result => plans.attention(actor, result.rooms)),
    agent.reminders(actor),
  ]);
  if (roomResult.status === "rejected") throw roomResult.reason;
  return {
    rooms: roomResult.value,
    plans: planResult.status === "fulfilled" ? planResult.value : null,
    reminders: reminderResult.status === "fulfilled" ? reminderResult.value : null,
  };
}
