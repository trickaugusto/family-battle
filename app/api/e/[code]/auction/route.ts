import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readAuction } from "../../../../../lib/server/read/auction";

/** Martelo, contadores, vendas recentes e ranking de saldos do leilão (RLS). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const auction = await readAuction(client, code);
  if (!auction) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(auction);
}
