import Link from "next/link";
import { notFound } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import type { Phase } from "../../../../lib/game/types";
import { nextStep } from "../../../../lib/ui/panel-view";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../lib/server/session";
import { AdvanceButton } from "./advance-button";
import { DayPanel } from "./day-panel";
import { SwitchPersonLink } from "./switch-person-link";
import styles from "./admin.module.css";

/** O pré-evento vai até draw_open; de draw_closed em diante é o dia do evento. */
const PREEVENT: Phase[] = ["setup", "draw_open"];

type EventRow = { id: string; code: string; phase: Phase };

async function requireAdmin(code: string): Promise<EventRow> {
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) notFound();

  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];
  if (!ev) notFound();

  const device = (
    await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid)
  ).data?.[0] as { participant_id: string | null; event_id: string } | undefined;
  const amAdmin =
    device?.event_id === ev.id &&
    device.participant_id &&
    ((
      await client
        .from("participants")
        .select("role")
        .eq("id", device.participant_id)
        .eq("role", "admin")
    ).data?.length ?? 0) > 0;
  if (!amAdmin) notFound();
  return ev;
}

export default async function AdminPanelPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();
  const ev = await requireAdmin(code);
  const preeventStep = PREEVENT.includes(ev.phase) ? nextStep(ev.phase) : null;
  const isPreevent = PREEVENT.includes(ev.phase);

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.kicker}>ORGANIZADOR</span>
        <h1 className={styles.title}>Painel</h1>
        <SwitchPersonLink code={ev.code} />
      </header>

      <nav className={styles.nav}>
        <Link href={`/e/${ev.code}/admin/participantes`} className={styles.navLink}>
          Participantes
        </Link>
        <Link href={`/e/${ev.code}/admin/cadastros`} className={styles.navLink}>
          Cadastros (sobremesas e ingredientes)
        </Link>
      </nav>

      {isPreevent ? (
        <section className={styles.stepCard}>
          {preeventStep ? (
            <>
              <span className={styles.chip}>{preeventStep.chip}</span>
              <p className={styles.stepTitle}>Próxima etapa</p>
              <AdvanceButton code={ev.code} to={preeventStep.to} cta={preeventStep.cta} />
            </>
          ) : null}
        </section>
      ) : (
        <DayPanel code={ev.code} phase={ev.phase} />
      )}
    </main>
  );
}
