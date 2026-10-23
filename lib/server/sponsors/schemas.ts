import { z } from "zod";

/** Schemas das ações de patrocínio. */

const tier = z.enum(["entrance", "master", "gold", "silver"]);

export const sponsorInputSchema = z.object({
  name: z.string().trim().min(1).max(40),
  slogan: z.string().trim().max(80).nullable(),
  tier,
  /** Preço da cota em centavos; nulo enquanto o usuário não decidir a tabela. */
  priceCents: z.number().int().min(0).max(10_000_000).nullable(),
});

export const sponsorIdSchema = z.object({ sponsorId: z.uuid() });

export const updateSponsorSchema = sponsorInputSchema.extend({ sponsorId: z.uuid() });

export const setPaidSchema = z.object({ sponsorId: z.uuid(), paid: z.boolean() });
