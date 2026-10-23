import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";

import { normalizeEventCode } from "../../../lib/game/identity";
import { canSignupAs } from "../../../lib/game/registration";
import type { Phase, Role } from "../../../lib/game/types";
import { createSessionClient } from "../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../lib/server/session";
import { isWelcome } from "../../../lib/ui/entry-routes";
import { EntryFlow } from "./entry/entry-flow";
import type { RosterPerson } from "./entry/entry-flow";
import { EntryHeader } from "./entry/entry-header";
import { WelcomeStep } from "./entry/welcome-step";
import { Home } from "./home/home";
import { HomeLive } from "./home/home-live";
import styles from "./entry/entry.module.css";

type EventRow = { id: string; code: string; name: string; phase: string };
type RosterRow = { participant_id: string; name: string; role: Role; has_pin: boolean };
type DeviceRow = { participant_id: string | null; event_id: string };
type SearchParams = Record<string, string | string[] | undefined>;

/** Participante vinculado a este aparelho neste evento, ou null. */
async function boundParticipant(client: SupabaseClient, eventId: string): Promise<string | null> {
  const authUid = await getAuthUid(client);
  if (!authUid) return null;
  const devices = (await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid))
    .data as DeviceRow[] | null;
  const bound = devices?.[0];
  return bound && bound.event_id === eventId ? bound.participant_id : null;
}

async function participantRole(client: SupabaseClient, participantId: string): Promise<Role | null> {
  const p = (await client.from("participants").select("role").eq("id", participantId)).data?.[0] as
    | { role: Role }
    | undefined;
  return p?.role ?? null;
}

async function memberName(client: SupabaseClient, participantId: string): Promise<string> {
  const p = (await client.from("participants").select("member_id").eq("id", participantId)).data?.[0] as
    | { member_id: string }
    | undefined;
  if (!p) return "";
  const m = (await client.from("members").select("name").eq("id", p.member_id)).data?.[0] as
    | { name: string }
    | undefined;
  return m?.name ?? "";
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const code = normalizeEventCode((await params).code);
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

  const participantId = await boundParticipant(client, ev.id);
  if (participantId) {
    // O organizador tem a superfície dele (D3): vai pro painel, não pra home
    // de participante (ele não cozinha, vota nem aposta).
    if ((await participantRole(client, participantId)) === "admin") {
      redirect(`/e/${ev.code}/admin`);
    }
    // PIN recém-criado: boas-vindas renderizadas pelo servidor, até o toque no botão.
    if (isWelcome(await searchParams)) {
      return (
        <main className={styles.screen}>
          <EntryHeader litBars={3} />
          <WelcomeStep name={await memberName(client, participantId)} code={ev.code} />
        </main>
      );
    }
    return (
      <>
        <HomeLive code={ev.code} />
        <Home code={ev.code} phase={ev.phase} participantId={participantId} />
      </>
    );
  }

  const roster = ((await client.rpc("event_roster", { p_code: ev.code })).data ?? []) as RosterRow[];
  const people: RosterPerson[] = roster.map((r) => ({
    participantId: r.participant_id,
    name: r.name,
    role: r.role,
    hasPin: r.has_pin,
  }));

  return <EntryFlow code={ev.code} people={people} cookSignupOpen={canSignupAs("cook", ev.phase as Phase)} />;
}
