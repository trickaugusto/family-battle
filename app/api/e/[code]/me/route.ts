import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../../lib/server/session";
import { readMe } from "../../../../../lib/server/read/me";

/** O que é só meu: meus bilhetes, meu voto da final e minha elegibilidade. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await readMe(client, code, authUid);
  if (!me) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(me);
}
