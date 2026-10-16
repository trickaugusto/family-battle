import { z } from "zod";

import { normalizeEventCode } from "../../game/identity";

/** Código do evento normalizado (trim + uppercase), rejeitado se inválido. */
const eventCode = z
  .string()
  .transform((raw) => normalizeEventCode(raw))
  .refine((code): code is string => code !== null, { message: "código inválido" });

const name = z.string().trim().min(1).max(40);
const choice = z.enum(["cook", "guest"]);

export const registerSchema = z.object({
  code: eventCode,
  name,
  choice,
  idempotencyKey: z.uuid(),
});

export const changeRoleSchema = z.object({ target: choice });

export const setPaidSchema = z.object({ participantId: z.uuid(), paid: z.boolean() });

export const renameSchema = z.object({ participantId: z.uuid(), name });

export const removeSchema = z.object({ participantId: z.uuid() });

export const addDessertSchema = z.object({
  name,
  recipeUrl: z.string().trim().min(1).optional(),
  recipeText: z.string().trim().min(1).optional(),
});

export const addIngredientSchema = z.object({ name });

export const removeItemSchema = z.object({ id: z.uuid() });

export const drawSchema = z.object({ kind: z.enum(["dessert", "ingredient"]) });

/**
 * Transições que o organizador avança pelo painel. O `ALLOWED` em
 * `advance.ts` é o gate real; o schema só valida que `to` é uma fase conhecida.
 */
export const advanceSchema = z.object({
  to: z.enum([
    "draw_open",
    "draw_closed",
    "checkin",
    "tasting",
    "qualif_betting",
    "qualif_revealed",
    "final_voting",
    "final_betting",
    "grand_reveal",
    "auction",
    "closed",
  ]),
  confirm: z.boolean(),
});
