import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readShowcase } from "../../../../../lib/server/read/showcase";

/** Vitrine de revenda e os meus presentes (RLS). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const showcase = await readShowcase(client, code);
  if (!showcase) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(showcase);
}
