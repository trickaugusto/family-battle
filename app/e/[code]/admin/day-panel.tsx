"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import type { Phase } from "../../../../lib/game/types";
import { AuctioneerPanel } from "./auctioneer/auctioneer-panel";
import { dayStep, isRevealPhase } from "../../../../lib/ui/day-step";
import { revealView } from "../../../../lib/ui/reveal-view";
import { Skeleton } from "../../../_ui/skeleton";
import {
  advancePhaseAction,
  advanceRevealAction,
  closeWindowNowAction,
} from "../../../../lib/server/actions/phase";
import { setCheckinAction } from "../../../../lib/server/actions/battle";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useCheckinDishes, useOdds, useReveal, useVotes } from "../../../../lib/realtime/hooks";
import styles from "./admin.module.css";

/** Status/métrica da fase atual, lido ao vivo. */
function useStatus(code: string, identity: string, phase: Phase): { label: string; metric: string } | null {
  const votes = useVotes(code, identity);
  const odds = useOdds(code, identity);
  if (phase === "tasting") {
    return { label: "Responderam o questionário", metric: `${votes.data?.voted ?? 0} de ${votes.data?.total ?? 0}` };
  }
  if (phase === "final_voting") {
    return { label: "Votaram (finalistas não votam)", metric: `${votes.data?.voted ?? 0} de ${votes.data?.total ?? 0}` };
  }
  if (phase === "qualif_betting" || phase === "final_betting") {
    const closesAtMs = odds.data?.window?.closesAtMs ?? null;
    const remaining = closesAtMs ? Math.max(0, Math.ceil((closesAtMs - Date.now()) / 1000)) : 0;
    const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
    const ss = String(remaining % 60).padStart(2, "0");
    return { label: "Janela de apostas aberta", metric: `${mm}:${ss}` };
  }
  return null;
}

export function DayPanel({ code, phase, identity }: { code: string; phase: Phase; identity: string }) {
  useEventChannel(code);
  const reveal = useReveal(code, identity);
  const status = useStatus(code, identity, phase);
  const [pending, startTransition] = useTransition();
  const [blocking, setBlocking] = useState<string[]>([]);
  const [confirmable, setConfirmable] = useState(false);

  const step = dayStep(phase);
  const showReveals = isRevealPhase(phase);
  // Segura só o bloco de revelação até o dado chegar: enquanto `reveal.data`
  // não existe, não pintamos o passo provisório (`revStep ?? 0`), que faria
  // aparecer um botão "Mostrar" indevido — e um clique precoce avançaria a
  // revelação de verdade no banco. O CTA de fase (vem do prop `phase`) fica.
  const revealLoading = reveal.isPending;
  const revStep = reveal.data?.revealStep ?? 0;
  const rv = revealView(phase, revStep);

  const advance = (confirm: boolean): void => {
    if (!step) return;
    startTransition(async () => {
      const result = await advancePhaseAction(code, { to: step.to, confirm });
      if (result.ok) {
        setBlocking([]);
        setConfirmable(false);
        return;
      }
      if (result.reason === "blocked") {
        setBlocking(result.messages);
        setConfirmable(result.kind === "needs_confirm");
      }
    });
  };

  const closeNow = (): void => {
    startTransition(async () => {
      await closeWindowNowAction(code);
    });
  };

  const nextReveal = (): void => {
    startTransition(async () => {
      await advanceRevealAction(code);
      void reveal.refetch();
    });
  };

  return (
    <section className={styles.stepCard}>
      <span className={styles.chip}>{step?.chip ?? "ENCERRADO"}</span>

      {phase === "checkin" ? <CheckinList code={code} identity={identity} /> : null}

      {phase === "auction" ? <AuctioneerPanel code={code} identity={identity} /> : null}

      {status ? (
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{status.label}</span>
          <span className={styles.statusMetric}>{status.metric}</span>
        </div>
      ) : null}

      {showReveals && revealLoading ? <Skeleton variant="card" /> : null}

      {showReveals && !revealLoading && rv ? (
        <div className={styles.revealChips}>
          {rv.steps.map((label, i) => (
            <span key={label} className={`${styles.revealChip} ${i <= revStep ? styles.revealChipDone : ""}`}>
              {label}
            </span>
          ))}
        </div>
      ) : null}

      {blocking.length > 0 ? (
        <ul className={styles.warnList}>
          {blocking.map((b) => (
            <li key={b} className={styles.warn}>
              {b}
            </li>
          ))}
        </ul>
      ) : null}

      {showReveals && !revealLoading && rv && !rv.isLast ? (
        <button type="button" className={styles.cta} disabled={pending} onClick={nextReveal}>
          Mostrar: {rv.steps[revStep + 1]}
        </button>
      ) : null}

      {step ? (
        <button type="button" className={styles.cta} disabled={pending} onClick={() => advance(confirmable)}>
          {confirmable ? "Avançar mesmo assim" : step.cta}
        </button>
      ) : (
        <p className={styles.done}>Evento encerrado. Obrigado por organizar!</p>
      )}

      {step?.closeable ? (
        <button type="button" className={styles.secondary} disabled={pending} onClick={closeNow}>
          Fechar apostas agora
        </button>
      ) : null}

      {phase === "auction" || phase === "closed" ? (
        <Link href={`/e/${code}/vitrine?aba=meus`} className={styles.secondaryLink}>
          Meus presentes e vitrine
        </Link>
      ) : null}

      {phase !== "closed" ? (
        <Link href={`/e/${code}/admin/cadastros?aba=presentes`} className={styles.secondaryLink}>
          Presentes do leilão
        </Link>
      ) : null}
    </section>
  );
}

/** Lista de pratos do check-in: o organizador confirma ou marca ausente. */
function CheckinList({ code, identity }: { code: string; identity: string }) {
  const checkin = useCheckinDishes(code, identity);
  const [pending, startTransition] = useTransition();
  const dishes = checkin.data?.dishes ?? [];

  const set = (dishId: string, status: "confirmed" | "absent" | "pending"): void => {
    startTransition(async () => {
      await setCheckinAction(code, { dishId, status });
      void checkin.refetch();
    });
  };

  // Segura a lista até o dado chegar, pra não piscar "Nenhum prato"/"0 de N".
  if (checkin.isPending) {
    return <Skeleton variant="line" count={3} />;
  }

  if (dishes.length === 0) {
    return <p className={styles.statusLabel}>Nenhum prato cadastrado ainda.</p>;
  }

  const confirmed = dishes.filter((d) => d.checkin === "confirmed").length;

  return (
    <div className={styles.checkinList}>
      <p className={styles.statusLabel}>
        {confirmed} de {dishes.length} confirmados
      </p>
      {dishes.map((d) => (
        <div key={d.dishId} className={styles.checkinRow}>
          <span className={styles.checkinName}>
            {d.cookName}
            <small>{d.dessertName}</small>
          </span>
          <span className={styles.checkinActions}>
            <button
              type="button"
              disabled={pending}
              className={d.checkin === "confirmed" ? styles.checkinOn : styles.checkinOff}
              onClick={() => set(d.dishId, d.checkin === "confirmed" ? "pending" : "confirmed")}
            >
              {d.checkin === "confirmed" ? "Chegou ✓" : "Confirmar"}
            </button>
            <button
              type="button"
              disabled={pending}
              className={d.checkin === "absent" ? styles.checkinAbsentOn : styles.checkinOff}
              onClick={() => set(d.dishId, d.checkin === "absent" ? "pending" : "absent")}
            >
              Ausente
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}
