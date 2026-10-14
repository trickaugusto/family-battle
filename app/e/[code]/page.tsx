import { normalizeEventCode } from "../../../lib/game/identity";
import type { Role } from "../../../lib/game/types";
import { createSessionClient } from "../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../lib/server/session";
import { EntryFlow } from "./entry/entry-flow";
import type { RosterPerson } from "./entry/entry-flow";
import { Home } from "./home/home";
import styles from "./entry/entry.module.css";

type EventRow = { id: string; code: string; name: string; phase: string };
type RosterRow = { participant_id: string; name: string; role: Role; has_pin: boolean };
type DeviceRow = { participant_id: string | null; event_id: string };

export default async function EventPage({ params }: { params: Promise<{ code: string }> }) {
  const raw = (await params).code;
  const code = normalizeEventCode(raw);
  const client = await createSessionClient();

  const event = code
    ? ((await client.rpc("event_public", { p_code: code })).data as EventRow[] | null)
    : null;
  if (!code || !event || event.length === 0) {
    return (
      <main className={styles.screen}>
        <p className={styles.notFound}>Não achamos esse evento. Confere as 4 letras na TV.</p>
      </main>
    );
  }
  const ev = event[0]!;

  // Já vinculado a uma pessoa deste evento? Vai pro início.
  const authUid = await getAuthUid(client);
  if (authUid) {
    const devices = (await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid)).data as
      | DeviceRow[]
      | null;
    const bound = devices?.[0];
    if (bound && bound.event_id === ev.id && bound.participant_id) {
      return <Home code={ev.code} phase={ev.phase} participantId={bound.participant_id} />;
    }
  }

  const roster = ((await client.rpc("event_roster", { p_code: ev.code })).data ?? []) as RosterRow[];
  const people: RosterPerson[] = roster.map((r) => ({
    participantId: r.participant_id,
    name: r.name,
    role: r.role,
    hasPin: r.has_pin,
  }));

  return <EntryFlow code={ev.code} people={people} />;
}
