import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { readRealtimeToken, realtimeTokenResponse } from "../../../../../lib/server/read/realtime-token";

/** JWT da sessão pro canal privado `event:{code}` (só pra device do evento). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const client = await createSessionClient();
  return realtimeTokenResponse(await readRealtimeToken(client, code));
}
