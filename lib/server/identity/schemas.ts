import { z } from "zod";

import { normalizeEventCode } from "../../game/identity";

/** Código do evento normalizado (trim + uppercase), rejeitado se inválido. */
const eventCode = z
  .string()
  .transform((raw) => normalizeEventCode(raw))
  .refine((code): code is string => code !== null, { message: "código inválido" });

export const codeSchema = z.object({ code: eventCode });

export const enterSchema = z.object({
  code: eventCode,
  participantId: z.uuid(),
  pin: z.string().regex(/^\d{4,6}$/),
  confirmPin: z
    .string()
    .regex(/^\d{4,6}$/)
    .optional(),
});

export const resetSchema = z.object({
  participantId: z.uuid(),
});

export type EnterParams = z.infer<typeof enterSchema>;
export type ResetParams = z.infer<typeof resetSchema>;
