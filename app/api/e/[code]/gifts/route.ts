import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readGifts } from "../../../../../lib/server/read/gifts";

/** Presentes do leilão com lance inicial, faixa e resumo (RLS). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const gifts = await readGifts(client, code);
  if (!gifts) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(gifts);
}
