import { notFound } from "next/navigation";

import { normalizeEventCode } from "../../../lib/game/identity";
import { resolveEvent } from "../../../lib/server/read/event";
import { tvStatus } from "../../../lib/server/read/tv";
import { createSessionClient } from "../../../lib/server/supabase/session-client";
import { ConnectTv } from "./connect-tv";
import { TvShell } from "./tv-shell";

/**
 * Rota da TV da sala (`/tv/[code]`). O servidor resolve o evento e o vínculo
 * do aparelho: `unbound` mostra a tela de conexão (D14), `connected` entrega o
 * shell. A troca de fase chega pelo canal e dá `router.refresh()`, que
 * re-executa este server component com a fase nova.
 */
export default async function TvPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();

  const client = await createSessionClient();
  const event = await resolveEvent(client, code);
  if (!event) notFound();

  const status = await tvStatus(client, event.code);
  if (status === "unbound") return <ConnectTv code={event.code} />;

  return <TvShell code={event.code} phase={event.phase} revealStep={event.revealStep} />;
}
