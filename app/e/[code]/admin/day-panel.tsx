"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import type { Phase } from "../../../../lib/game/types";
import { AuctioneerPanel } from "./auctioneer/auctioneer-panel";
import { CheckinStep } from "./checkin-step";
import { TastingTable } from "./tasting-table";
import { CloseEventControl } from "./close-event";
import { AUCTION_EXPLAINER, showAuctionExplainer } from "../../../../lib/ui/auction-explainer";
import { dayStep, isRevealPhase } from "../../../../lib/ui/day-step";
import { advanceCtaState, dayCtaEmphasis, nextRevealLabel } from "../../../../lib/ui/admin-day-cta";
import { buttonState } from "../../../../lib/ui/button-state";
import { revealView } from "../../../../lib/ui/reveal-view";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { Skeleton } from "../../../_ui/skeleton";
import {
  advancePhaseAction,
  advanceRevealAction,
  closeWindowNowAction,
} from "../../../../lib/server/actions/phase";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useCheckinDishes, useOdds, useReveal, useVotes } from "../../../../lib/realtime/hooks";
import { isNumbered } from "../../../../lib/ui/tasting-table";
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
  const odds = useOdds(code, identity);
  const status = useStatus(code, identity, phase);
  const [pending, startTransition] = useTransition();
  const [blocking, setBlocking] = useState<string[]>([]);
  const [confirmable, setConfirmable] = useState(false);

  const step = dayStep(phase);
  // No check-in, "Começar a degustação" só aparece depois de sortear a numeração.
  const checkin = useCheckinDishes(code, identity);
  const waitingNumbering = phase === "checkin" && !(checkin.data && isNumbered(checkin.data.dishes));
  const showReveals = isRevealPhase(phase);
  // Segura só o bloco de revelação até o dado chegar: enquanto `reveal.data`
  // não existe, não pintamos o passo provisório (`revStep ?? 0`), que faria
  // aparecer um botão "Mostrar" indevido — e um clique precoce avançaria a
  // revelação de verdade no banco. O CTA de fase (vem do prop `phase`) fica.
  const revealLoading = reveal.isPending;
  const revStep = reveal.data?.revealStep ?? 0;
  const rv = revealView(phase, revStep);

  const advanceCta = advanceCtaState({ pending, confirmable, cta: step?.cta ?? "" });
  const closesAtMs = odds.data?.window?.closesAtMs ?? null;
  const windowOpen = Boolean(step?.closeable && closesAtMs !== null && closesAtMs > Date.now());
  const emphasis = dayCtaEmphasis({
    revealsLeft: showReveals && !revealLoading && rv !== null && !rv.isLast,
    windowOpen,
  });
  const ctaClass = (e: "primary" | "secondary"): string =>
    `${e === "primary" ? styles.cta : styles.secondary} ${actionButtonClass}`;
  const closeNowCta = buttonState({ pending, idleLabel: "Fechar apostas agora" });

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

      {phase === "checkin" ? <CheckinStep code={code} identity={identity} /> : null}

      {phase === "tasting" || phase === "qualif_betting" ? <TastingTable code={code} identity={identity} /> : null}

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

      {blocking.length > 0 && !step?.final ? (
        <ul className={styles.warnList}>
          {blocking.map((b) => (
            <li key={b} className={styles.warn}>
              {b}
            </li>
          ))}
        </ul>
      ) : null}

      {showReveals && !revealLoading && rv && !rv.isLast && rv.steps[revStep + 1] ? (
        <button
          type="button"
          className={`${styles.cta} ${actionButtonClass}`}
          disabled={pending}
          aria-busy={pending}
          onClick={nextReveal}
        >
          {nextRevealLabel(rv.steps[revStep + 1]!)}
          {pending ? <ButtonSpinner /> : null}
        </button>
      ) : null}

      {step?.closeable && windowOpen ? (
        <button
          type="button"
          className={ctaClass(emphasis.closeNow)}
          disabled={closeNowCta.disabled}
          aria-busy={closeNowCta.busy}
          onClick={closeNow}
        >
          {closeNowCta.label}
          {closeNowCta.busy ? <ButtonSpinner /> : null}
        </button>
      ) : null}
      {showAuctionExplainer(phase) ? (
        <div className={styles.explainer}>
          <strong className={styles.explainerTitle}>{AUCTION_EXPLAINER.title}</strong>
          <ul className={styles.explainerList}>
            {AUCTION_EXPLAINER.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {step && !step.final && !waitingNumbering ? (
        <button
          type="button"
          className={ctaClass(emphasis.advance)}
          disabled={advanceCta.disabled}
          aria-busy={advanceCta.busy}
          onClick={() => advance(confirmable)}
        >
          {advanceCta.label}
          {advanceCta.busy ? <ButtonSpinner /> : null}
        </button>
      ) : null}
      {!step ? <p className={styles.done}>Evento encerrado. Obrigado por organizar!</p> : null}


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

      {step?.final ? (
        <CloseEventControl
          label={step.cta}
          pending={pending}
          messages={blocking}
          serverAsksConfirm={confirmable}
          onConfirm={advance}
          onCancel={() => {
            setBlocking([]);
            setConfirmable(false);
          }}
        />
      ) : null}
    </section>
  );
}
