import { z } from "zod";

/** Schemas das ações do leilão e da vitrine. */

const price = z.number().int().min(10).max(100_000);

export const stepStartBidSchema = z.object({
  itemId: z.uuid(),
  delta: z.union([z.literal(1), z.literal(-1)]),
});

export const sellSchema = z.object({
  itemId: z.uuid(),
  buyerId: z.uuid(),
  price,
  idempotencyKey: z.uuid(),
});

/** `expectedPassCount`: quantos "sem lance" o leiloeiro viu (retentativa não passa 2×). */
export const passSchema = z.object({
  itemId: z.uuid(),
  expectedPassCount: z.number().int().min(0),
  idempotencyKey: z.uuid(),
});

export const registerSchema = z.object({ itemId: z.uuid(), name: z.string().trim().min(1).max(40) });

export const listingSchema = z.object({ itemId: z.uuid(), price: price.nullable() });

export const buySchema = z.object({
  itemId: z.uuid(),
  expectedPrice: z.number().int().min(10),
  idempotencyKey: z.uuid(),
});
