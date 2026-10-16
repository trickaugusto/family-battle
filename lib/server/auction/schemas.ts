import { z } from "zod";

/** Schemas das ações do leilão e da vitrine. */

export const stepStartBidSchema = z.object({
  itemId: z.uuid(),
  delta: z.union([z.literal(1), z.literal(-1)]),
});
