import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readOdds } from "../../../../../lib/server/read/odds";

/** Odds ao vivo da fase atual (mercados, opções, janela, server_now). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const odds = await readOdds(client, code);
  if (!odds) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(odds);
}
