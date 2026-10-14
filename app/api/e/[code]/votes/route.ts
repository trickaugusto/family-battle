import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readVotes } from "../../../../../lib/server/read/votes";

/** Progresso do questionário (vote_progress). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const votes = await readVotes(client, code);
  if (!votes) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(votes);
}
