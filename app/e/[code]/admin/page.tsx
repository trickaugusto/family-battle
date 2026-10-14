import Link from "next/link";
import { notFound } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import type { Phase } from "../../../../lib/game/types";
import { nextStep } from "../../../../lib/ui/panel-view";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../lib/server/session";
import { AdvanceButton } from "./advance-button";
import { SwitchPersonLink } from "./switch-person-link";
import styles from "./admin.module.css";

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
  const step = nextStep(ev.phase);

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

      <section className={styles.stepCard}>
        {step ? (
          <>
            <span className={styles.chip}>{step.chip}</span>
            <p className={styles.stepTitle}>Próxima etapa</p>
            <AdvanceButton code={ev.code} to={step.to} cta={step.cta} />
          </>
        ) : (
          <p className={styles.done}>O pré-evento terminou. O resto do painel chega no dia do evento.</p>
        )}
      </section>
    </main>
  );
}
