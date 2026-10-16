import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import type { Phase } from "../../../../lib/game/types";
import { getAuthUid } from "../../../../lib/server/session";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { DegustacaoView } from "./degustacao-view";
import styles from "./degustacao.module.css";

type EventRow = { id: string; code: string; phase: Phase };
type DeviceRow = { participant_id: string | null; event_id: string };

export default async function DegustacaoPage({ params }: { params: Promise<{ code: string }> }) {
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

  if (ev.phase !== "tasting") {
    return (
      <main className={styles.screen}>
        <Link href={`/e/${ev.code}`} className={styles.back} aria-label="Voltar ao início">
          ‹
        </Link>
        <p className={styles.closed}>A degustação não está aberta agora.</p>
      </main>
    );
  }

  return <DegustacaoView code={ev.code} participantId={device.participant_id} />;
}
