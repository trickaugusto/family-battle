import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readReveal } from "../../../../../lib/server/read/reveal";

/** Estado das revelações: fase, reveal_step e os resultados liberados. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const reveal = await readReveal(client, code);
  if (!reveal) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(reveal);
}
