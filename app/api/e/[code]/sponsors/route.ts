import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readSponsors } from "../../../../../lib/server/read/sponsors";

/** Patrocinadores do evento (RLS: pago pra todos, não-pago só pro admin). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const sponsors = await readSponsors(client, code);
  if (!sponsors) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(sponsors);
}
