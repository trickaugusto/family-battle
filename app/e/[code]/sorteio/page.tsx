import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import type { Phase } from "../../../../lib/game/types";
import { loadMyDraw, loadPoolNames } from "../../../../lib/server/draw/read";
import { getAuthUid } from "../../../../lib/server/session";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { DrawView } from "./draw-view";
import styles from "./sorteio.module.css";

type EventRow = { id: string; code: string; phase: Phase };
type DeviceRow = { participant_id: string | null; event_id: string };
type ParticipantRow = { role: string };

export default async function SorteioPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();

  const client = await createSessionClient();
  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];
  if (!ev) notFound();

  const authUid = await getAuthUid(client);
  const device = authUid
    ? ((await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid))
        .data?.[0] as DeviceRow | undefined)
    : undefined;
  // Precisa estar vinculado a este evento como cozinheiro.
  if (!device?.participant_id || device.event_id !== ev.id) redirect(`/e/${ev.code}`);

  const participant = (
    await client.from("participants").select("role").eq("id", device.participant_id)
  ).data?.[0] as ParticipantRow | undefined;
  if (participant?.role !== "cook") redirect(`/e/${ev.code}`);

  const draw = authUid ? await loadMyDraw(authUid) : null;
  const pool = authUid ? await loadPoolNames(authUid) : { desserts: [], ingredients: [] };

  return (
    <main className={styles.screen}>
      <Link href={`/e/${ev.code}`} className={styles.back} aria-label="Voltar ao início">
        ‹
      </Link>
      <h1 className={styles.title}>Seu sorteio secreto</h1>
      <p className={styles.secret}>
        Só você vê o resultado. O sigilo é o que garante a degustação às cegas.
      </p>
      {ev.phase === "draw_open" ? (
        <DrawView
          code={ev.code}
          draw={draw ?? { dessert: null, ingredient: null, rerollUsed: false }}
          pool={pool}
        />
      ) : (
        <p className={styles.note}>O sorteio não está aberto agora.</p>
      )}
    </main>
  );
}
