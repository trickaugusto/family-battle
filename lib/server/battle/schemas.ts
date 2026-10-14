import { z } from "zod";

/** Schemas das ações do dia do evento (batalha). */

export const setCheckinSchema = z.object({
  dishId: z.uuid(),
  status: z.enum(["confirmed", "absent", "pending"]),
});
