"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState, type CSSProperties } from "react";

import { courageBonusPct } from "../../../../../lib/game/odds";
import type { Phase, Stage } from "../../../../../lib/game/types";
import { useClosing, useOdds, useVotes } from "../../../../../lib/realtime/hooks";
import { Skeleton } from "../../../../_ui/skeleton";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import { OddArrow } from "./odd-arrow";
import { CourageNotice } from "./courage-notice";
import { TurboNotice } from "./turbo-notice";
import {
  bettingClosed,
  countdown,
  liveLabel,
  marketFootLabel,
  optionLabel,
  potLine,
  progressLine,
  showCourageBanner,
  tvTopOptions,
  waitingDone,
  waitingLabel,
} from "../../../../../lib/ui/tv/odds-view";
import { serverClockNow } from "../../../../../lib/ui/tv/clock";
import styles from "./odds.module.css";

/** Título e descrição de cada mercado da classificatória/final (artboard). */
const MARKET_META: Record<string, { title: string; desc: string }> = {
  leader: { title: "Líder", desc: "1º lugar nas notas" },
  runner_up: { title: "Vice", desc: "2º lugar nas notas" },
  lantern: { title: "Lanterna", desc: "Último lugar nas notas" },
  controversial: { title: "Mais polêmico", desc: "Mais dividido, do 3º ao penúltimo" },
  duel: { title: "Duelo", desc: "Quem leva a final" },
  margin: { title: "Lavada ou apertada", desc: "Diferença de votos" },
};

/** O que a espera de cada fase pede do participante (subtítulo da tela cheia). */
const WAITING_HINT: Partial<Record<Phase, string>> = {
  tasting: "Prove cada prato e responda o questionário no seu celular.",
  final_voting: "Vote no seu prato favorito da grande final pelo celular.",
};

/** Relógio de 1s pro countdown e pro bônus de coragem, sem polling de rede. */
function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * Barra de progresso + contador "N de M já responderam · faltam K". Dado
 * agregado (sem nada pessoal) de `useVotes`; na degustação conta quem
 * completou o questionário, no voto da final os finalistas já saem do total.
 */
function ProgressCounter({ voted, total }: { voted: number; total: number }) {
  const done = waitingDone(voted, total);
  const pct = done ? 100 : total > 0 ? Math.min(100, Math.round((voted / total) * 100)) : 0;
  return (
    <div className={styles.progress}>
      <div
        className={styles.progressBar}
        role="progressbar"
        aria-valuenow={voted}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div className={styles.progressFill} style={{ width: `${pct}%` }} />
      </div>
      <div className={`${styles.progressText} ${done ? styles.progressDone : ""}`}>
        {done ? "Todo mundo respondeu ✓ · aguardando o próximo passo" : progressLine(voted, total)}
      </div>
    </div>
  );
}

/**
 * Tela cheia de espera (degustação / voto da final): título gigante, o que
 * está acontecendo e o contador de progresso. Derivada só da `phase` recebida
 * por prop — a troca de fase cai aqui na hora, sem esperar a query das odds
 * (fim do flick).
 */
function WaitingScreen({ label, hint, code, identity }: { label: string; hint: string; code: string; identity: string }) {
  const votes = useVotes(code, identity);
  return (
    <div className={`${styles.screen} ${styles.full}`}>
      <div className={styles.liveRow}>
        <span className={styles.liveDot} />
        AO VIVO
      </div>
      <div className={styles.fullTitle}>{label}</div>
      <div className={styles.fullHint}>{hint}</div>
      {votes.isPending ? (
        <Skeleton variant="card" height="120px" width="900px" />
      ) : (
        <ProgressCounter voted={votes.data?.voted ?? 0} total={votes.data?.total ?? 0} />
      )}
    </div>
  );
}

/**
 * Tela cheia "APOSTAS FECHADAS" com animação de entrada (carimbo que entra
 * girando/encolhendo; `prefers-reduced-motion` → fade seco). A janela de
 * apostas acabou mas a fase ainda é de aposta: o servidor vai resolver os
 * mercados e avançar.
 */
function ClosedScreen() {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className={`${styles.screen} ${styles.full}`}>
      <motion.div
        className={styles.closedStamp}
        initial={reduce ? { opacity: 0 } : { scale: 2.4, rotate: -14, opacity: 0 }}
        animate={reduce ? { opacity: 1 } : { scale: 1, rotate: -4, opacity: 1 }}
        transition={reduce ? { duration: 0.3 } : { type: "spring", stiffness: 380, damping: 18 }}
      >
        APOSTAS FECHADAS
      </motion.div>
      <motion.div
        className={styles.fullHint}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduce ? 0.3 : 0.5, delay: reduce ? 0 : 0.25 }}
      >
        As apostas já foram contadas. O resultado vem a seguir.
      </motion.div>
    </div>
  );
}

export default function OddsScene({ code, identity, phase }: TvSceneProps) {
  const odds = useOdds(code, identity);
  const closing = useClosing(code, identity);
  const now = useClock();

  const typedPhase = phase as Phase;
  const waiting = waitingLabel(typedPhase);

  // 1) Espera (degustação / voto da final): deriva só da fase, sem odds.
  if (waiting) {
    return (
      <WaitingScreen
        label={waiting}
        hint={WAITING_HINT[typedPhase] ?? ""}
        code={code}
        identity={identity}
      />
    );
  }

  const data = odds.data;
  // Flick: na troca de fase o shell dá router.refresh() (fase nova por prop) e
  // invalida a query das odds ao mesmo tempo. Enquanto a query não recarregar,
  // `data.phase` ainda é a fase anterior (mercados do stage velho). Trata esse
  // dado como obsoleto e mostra skeleton até a fase bater.
  const stale = !!data && data.phase !== phase;

  if (odds.isPending || stale) {
    return (
      <div className={styles.screen}>
        <Skeleton variant="card" height="200px" />
        <Skeleton variant="card" height="600px" />
      </div>
    );
  }

  const window = data?.window ?? null;
  const serverNow = data?.serverNowMs ?? now;
  // Ancorado no instante do servidor da última leitura e somado ao tempo local
  // decorrido: o cronômetro anda a cada 1 s, não só nos repolls do `useOdds`.
  const nowMs = data ? serverClockNow(serverNow, odds.dataUpdatedAt, now) : now;

  // 2) Apostas fechadas: a janela passou mas a fase ainda é de aposta.
  if (bettingClosed(typedPhase, window?.closesAtMs ?? null, nowMs)) {
    return <ClosedScreen />;
  }

  const elapsedMs = window ? Math.max(0, nowMs - window.opensAtMs) : 0;
  const stage: Stage = window?.stage === "final" ? "final" : "qualif";
  const bonusPct = window ? courageBonusPct(elapsedMs, stage) : 0;

  const boostedActive = (data?.markets ?? []).some((m) => m.options.some((o) => o.boosted));

  const boostedIds: string[] = [];
  const labelById: Record<string, string> = {};
  for (const m of data?.markets ?? []) {
    for (const o of m.options) {
      labelById[o.optionId] = optionLabel(o);
      if (o.boosted) boostedIds.push(o.optionId);
    }
  }

  // 3) Janela de apostas aberta: a grade de odds.
  return (
    <div className={styles.screen}>
      <header className={styles.topBar}>
        <div className={styles.brandCol}>
          <div className={styles.brand}>FAMILY BATTLE</div>
          <div className={styles.liveRow}>
            <span className={styles.liveDot} />
            {liveLabel(stage)}
          </div>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Pote da batalha</div>
            <div className={styles.potValue}>{potLine(closing.data?.pot ?? null)}</div>
          </div>
          <div className={styles.divider} />
          <div className={styles.stat}>
            <div className={styles.statLabel}>Apostas fecham em</div>
            <div className={styles.clock}>
              {window ? countdown(window.closesAtMs, nowMs) : "—"}
            </div>
          </div>
        </div>
      </header>

      {boostedActive ? (
        <div className={styles.turboOn}>
          <div className={styles.turboHead}>
            <span className={styles.turboBolt} aria-hidden>
              ⚡
            </span>
            <div className={styles.turboLabel}>ODD TURBINADA</div>
          </div>
          <div className={styles.turboHint}>próxima turbinada a qualquer momento</div>
        </div>
      ) : showCourageBanner(bonusPct) ? (
        <div className={styles.turboOff}>
          <div className={styles.bonusCol}>
            <div className={styles.bonusTitle}>BÔNUS DE CORAGEM +{bonusPct}%</div>
            <div className={styles.bonusSub}>Quem aposta cedo ganha mais na odd travada</div>
          </div>
          <div className={styles.nextTurbo}>próxima turbinada a qualquer momento</div>
        </div>
      ) : null}

      <CourageNotice bonusPct={bonusPct} />
      <TurboNotice boostedIds={boostedIds} labelById={labelById} />

      <div
        className={styles.markets}
        style={{ "--market-cols": Math.max(1, data?.markets.length ?? 1) } as CSSProperties}
      >
        {(data?.markets ?? []).map((m) => {
          const meta = MARKET_META[m.kind] ?? { title: m.kind, desc: "" };
          const top = tvTopOptions(m);
          const total = m.options.reduce((s, o) => s + o.stakedTotal, 0);
          return (
            <div key={m.marketId} className={styles.marketCard}>
              <div className={styles.marketHead}>
                <div className={styles.marketTitle}>{meta.title}</div>
                <div className={styles.marketDesc}>{meta.desc}</div>
              </div>
              <div className={styles.rows}>
                {top.map((r) => (
                  <div
                    key={r.optionId}
                    className={`${styles.row} ${r.boosted ? styles.rowBoosted : ""}`}
                  >
                    <div className={styles.rowLeft}>
                      <span className={styles.rank}>{r.rank}º</span>
                      <span className={styles.number}>{r.label}</span>
                    </div>
                    <span className={styles.oddCell}>
                      <OddArrow oddBp={r.oddBp} />
                      <span className={`${styles.odd} ${r.boosted ? styles.oddBoosted : ""}`}>
                        {r.odd}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
              <div className={styles.marketFoot}>
                <span>{marketFootLabel(m.slots, m.options.length)}</span>
                <span className={styles.marketTotal}>{total.toLocaleString("pt-BR")} moedas</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
