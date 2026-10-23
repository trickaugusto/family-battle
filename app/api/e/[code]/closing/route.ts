import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readClosing } from "../../../../../lib/server/read/closing";

/** Encerramento: pote, ranking de diversão, presente mais caro e troféus (RLS). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const closing = await readClosing(client, code);
  if (!closing) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(closing);
}
