import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import type { Phase } from "../../../../lib/game/types";
import { getAuthUid } from "../../../../lib/server/session";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { ApostasView } from "./apostas-view";
import styles from "./apostas.module.css";

type EventRow = { id: string; code: string; phase: Phase };
type DeviceRow = { participant_id: string | null; event_id: string };

const BETTING: Phase[] = ["qualif_betting", "final_betting"];

export default async function ApostasPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();

  const client = await createSessionClient();
  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];
  if (!ev) notFound();

  const authUid = await getAuthUid(client);
  const device = authUid
    ? ((await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid)).data?.[0] as
        | DeviceRow
        | undefined)
    : undefined;
  if (!device?.participant_id || device.event_id !== ev.id) redirect(`/e/${ev.code}`);

  if (!BETTING.includes(ev.phase)) {
    return (
      <main className={styles.screen}>
        <Link href={`/e/${ev.code}`} className={styles.back} aria-label="Voltar ao início">
          ‹
        </Link>
        <p className={styles.closed}>As apostas não estão abertas agora.</p>
      </main>
    );
  }

  return <ApostasView code={ev.code} participantId={device.participant_id} />;
}
