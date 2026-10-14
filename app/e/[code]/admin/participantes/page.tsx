import Link from "next/link";
import { notFound } from "next/navigation";

import { normalizeEventCode } from "../../../../../lib/game/identity";
import type { Role } from "../../../../../lib/game/types";
import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../../lib/server/session";
import { type AdminRow, rowSubline, summarize } from "../../../../../lib/ui/participants-view";
import { ResetPinButton } from "./reset-pin-button";
import { RowActions } from "./row-actions";
import styles from "./participants.module.css";

type EventRow = { id: string; code: string };
type ParticipantRow = {
  id: string;
  role: Role;
  paid: boolean;
  has_pin: boolean;
  member_id: string;
};
type MemberRow = { id: string; name: string };
type DeviceRow = { auth_uid: string; participant_id: string | null };

export default async function ParticipantsPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();

  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) notFound();

  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];
  if (!ev) notFound();

  // Guarda: o aparelho precisa estar vinculado ao admin deste evento.
  const myDevice = (
    await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid)
  ).data as { participant_id: string | null; event_id: string }[] | null;
  const bound = myDevice?.[0];
  const amAdmin =
    bound?.event_id === ev.id &&
    bound.participant_id &&
    ((
      await client.from("participants").select("role").eq("id", bound.participant_id).eq("role", "admin")
    ).data?.length ?? 0) > 0;
  if (!amAdmin) notFound();

  const participants = ((
    await client.from("participants").select("id, role, paid, has_pin, member_id").eq("event_id", ev.id)
  ).data ?? []) as ParticipantRow[];
  const members = ((await client.from("members").select("id, name")).data ?? []) as MemberRow[];
  const devices = ((
    await client.from("devices").select("auth_uid, participant_id").eq("event_id", ev.id)
  ).data ?? []) as DeviceRow[];

  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  const deviceCount = new Map<string, number>();
  for (const d of devices) {
    if (d.participant_id) deviceCount.set(d.participant_id, (deviceCount.get(d.participant_id) ?? 0) + 1);
  }

  const rows: AdminRow[] = participants
    .map((p) => ({
      participantId: p.id,
      name: nameOf.get(p.member_id) ?? "—",
      role: p.role,
      paid: p.paid,
      hasPin: p.has_pin,
      devices: deviceCount.get(p.id) ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  const s = summarize(rows);

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Link href={`/e/${ev.code}`} className={styles.back} aria-label="Voltar ao início">
          ‹
        </Link>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Participantes</h1>
          <span className={styles.summary}>
            {s.people} pessoas · {s.paid}/{s.cooks} pagaram · {s.joined} já entraram
          </span>
        </div>
      </header>

      <div className={styles.list}>
        {rows.map((row) => (
          <div key={row.participantId} className={styles.row}>
            <div className={styles.rowInfo}>
              <span className={styles.rowName}>{row.name}</span>
              <span
                className={`${styles.rowSub} ${row.hasPin ? styles.rowSubJoined : styles.rowSubPending}`}
              >
                {rowSubline(row)}
              </span>
            </div>
            <div className={styles.actions}>
              {row.role !== "admin" ? (
                <RowActions
                  code={ev.code}
                  participantId={row.participantId}
                  name={row.name}
                  role={row.role}
                  paid={row.paid}
                />
              ) : null}
              {row.hasPin && row.role !== "admin" ? (
                <ResetPinButton participantId={row.participantId} />
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
