import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../../lib/server/session";
import { readTasting } from "../../../../../lib/server/read/tasting";

/** Dados do questionário do participante (pratos, opções, próprio prato, minhas notas). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const data = await readTasting(client, code, authUid);
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(data);
}
