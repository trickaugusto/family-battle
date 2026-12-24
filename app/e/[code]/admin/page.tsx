import { notFound } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import { minDessertPool } from "../../../../lib/game/draw";
import type { Phase, Role } from "../../../../lib/game/types";
import type { ChipTone } from "../../../../lib/ui/admin-panel-view";
import { panelStage, preparationChecklist } from "../../../../lib/ui/admin-panel-view";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../lib/server/session";
import { readDrawProgress } from "../../../../lib/server/read/draw-progress";
import { AdvanceButton } from "./advance-button";
import { DayPanel } from "./day-panel";
import { DishPhotosCard } from "./dish-photos-card";
import { DrawProgress } from "./draw-progress";
import { EventQrCard } from "./event-qr-card";
import { PrepChecklist } from "./prep-checklist";
import { SwitchPersonLink } from "./switch-person-link";
import styles from "./admin.module.css";

/** O pré-evento vai até draw_closed; de checkin em diante é o dia do evento. */
const PREEVENT: Phase[] = ["setup", "draw_open", "draw_closed"];

type EventRow = { id: string; code: string; name: string; phase: Phase };
type ParticipantRow = { role: Role; paid: boolean };
type PoolRow = { desserts_available: number; ingredients_available: number };

const CHIP_TONE: Record<ChipTone, string | undefined> = {
  lime: styles.chipLime,
  pink: styles.chipPink,
  gold: styles.chipGold,
};

async function requireAdmin(code: string): Promise<{ ev: EventRow; authUid: string }> {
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
      await client.from("participants").select("role").eq("id", device.participant_id).eq("role", "admin")
    ).data?.length ?? 0) > 0;
  if (!amAdmin) notFound();
  return { ev, authUid };
}

export default async function AdminPanelPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();
  const { ev, authUid } = await requireAdmin(code);

  const client = await createSessionClient();

  // Contagens pro checklist de preparação.
  const participants = ((await client.from("participants").select("role, paid").eq("event_id", ev.id)).data ??
    []) as ParticipantRow[];
  const cooks = participants.filter((p) => p.role === "cook");
  const paidCooks = cooks.filter((p) => p.paid).length;

  const battle = (await client.from("games").select("id").eq("event_id", ev.id).eq("type", "battle")).data?.[0] as
    | { id: string }
    | undefined;
  const pool = battle
    ? ((await client.rpc("pool_count", { p_game_id: battle.id })).data as PoolRow[] | null)?.[0]
    : undefined;
  // Conta as sobremesas ainda disponíveis no pool. Em setup/draw_open isso é o
  // total cadastrado; depois do sorteio (draw_closed) as já atribuídas somem do
  // "available", então o número encolhe — aceitável, já que o checklist serve
  // de referência antes do sorteio. O total histórico fica pro Plano 6.
  const dessertsTotal = pool ? pool.desserts_available : 0;

  const stage = panelStage(ev.phase, { paidCooks, totalCooks: cooks.length });
  const checklist = preparationChecklist({
    people: participants.length,
    cooks: cooks.length,
    paidCooks,
    potReais: paidCooks * 10,
    desserts: dessertsTotal,
    // Mesmo critério do sorteio (`checkDrawOpen`) e da aba Sobremesas: cozinheiros pagos.
    dessertMin: minDessertPool(paidCooks),
  });

  const isPreevent = PREEVENT.includes(ev.phase);
  const drawProgress = ev.phase === "draw_open" ? await readDrawProgress(authUid) : null;

  if (!isPreevent) {
    return (
      <main className={styles.screen}>
        <header className={styles.headerRow}>
          <div>
            <span className={styles.kicker}>ADMIN</span>
            <h1 className={styles.title}>{ev.name}</h1>
          </div>
          <SwitchPersonLink code={ev.code} />
        </header>
        <DayPanel code={ev.code} phase={ev.phase} identity={authUid} />
      </main>
    );
  }

  return (
    <main className={styles.screen}>
      <header className={styles.headerRow}>
        <div>
          <span className={styles.kicker}>ADMIN</span>
          <h1 className={styles.title}>{ev.name}</h1>
        </div>
        {stage ? <span className={`${styles.phaseChip} ${CHIP_TONE[stage.chipTone]}`}>{stage.chip}</span> : null}
      </header>

      <EventQrCard code={ev.code} />

      <span className={styles.sectionLabel}>PREPARAÇÃO</span>
      <PrepChecklist code={ev.code} rows={checklist} />

      {drawProgress ? <DrawProgress progress={drawProgress} /> : null}
      {ev.phase === "draw_closed" ? <DishPhotosCard code={ev.code} identity={authUid} /> : null}

      <div className={styles.spacer} />

      {stage ? (
        <section className={styles.footerCard}>
          <div className={styles.stepHead}>
            <span className={styles.stepLabel}>PRÓXIMA ETAPA</span>
            <span className={styles.stepCount}>{stage.stepCount}</span>
          </div>
          <p className={styles.stepNext}>{stage.nextTitle}</p>
          <AdvanceButton code={ev.code} to={stage.to} cta={stage.cta} warn={stage.warn} />
        </section>
      ) : null}

      <SwitchPersonLink code={ev.code} />
    </main>
  );
}
