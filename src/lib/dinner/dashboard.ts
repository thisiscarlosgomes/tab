import { z } from "zod";
import { listSchema } from "./client-schema";
import { planSchema } from "./plans/model";
import { reminderSchema } from "./agent/model";

export const dashboardSchema = z.object({
  rooms: listSchema,
  plans: z.array(planSchema.extend({ roomName: z.string() })).nullable(),
  reminders: z.array(reminderSchema).nullable(),
});
