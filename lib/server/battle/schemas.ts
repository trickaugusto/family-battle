import { z } from "zod";

/** Schemas das ações do dia do evento (batalha). */

export const setCheckinSchema = z.object({
  dishId: z.uuid(),
  status: z.enum(["confirmed", "absent", "pending"]),
});

const score = z.number().int().min(1).max(5);

export const saveRatingSchema = z.object({
  dishId: z.uuid(),
  tasty: score,
  looks: score,
  creative: score,
  faithful: score,
  ingredientGuess: z.number().int().min(1).max(4),
});

export const placeBetSchema = z.object({
  optionId: z.uuid(),
  stake: z.number().int().min(10).max(100),
  expectedOddBp: z.number().int().positive(),
  idempotencyKey: z.uuid(),
});

export const finalVoteSchema = z.object({ dishId: z.uuid() });
