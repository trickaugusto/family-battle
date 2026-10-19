"use client";

import { useEffect, useState } from "react";

import { courageBonusPct } from "../../../../../lib/game/odds";
import type { Stage } from "../../../../../lib/game/types";
import { useClosing, useOdds } from "../../../../../lib/realtime/hooks";
import { Skeleton } from "../../../../_ui/skeleton";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import { countdown, potLine, tvTopOptions, waitingLabel } from "../../../../../lib/ui/tv/odds-view";
import styles from "./odds.module.css";

/** Título e descrição de cada mercado da classificatória/final (artboard). */
const MARKET_META: Record<string, { title: string; desc: string }> = {
  leader: { title: "Líder", desc: "1º lugar nas notas" },
  runner_up: { title: "Vice", desc: "2º lugar nas notas" },
  lantern: { title: "Lanterna", desc: "Último lugar nas notas" },
  controversial: { title: "Mais polêmico", desc: "Mais dividido, do 3º ao penúltimo" },
  duel: { title: "Duelo", desc: "Quem leva a final" },
  margin: { title: "Margem", desc: "Diferença de votos" },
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

export default function OddsScene({ code, identity, phase }: TvSceneProps) {
  const odds = useOdds(code, identity);
  const closing = useClosing(code, identity);
  const now = useClock();

  const waiting = waitingLabel(phase as Parameters<typeof waitingLabel>[0]);

  if (odds.isPending) {
    return (
      <div className={styles.screen}>
        <Skeleton variant="card" height="200px" />
        <Skeleton variant="card" height="600px" />
      </div>
    );
  }

  const data = odds.data;
  const window = data?.window ?? null;
  const serverNow = data?.serverNowMs ?? now;
  // Deriva do relógio local a partir do instante do servidor, pra o cronômetro
  // andar entre os repolls de 3s do `useOdds`.
  const nowMs = now - (now - serverNow);
  const elapsedMs = window ? Math.max(0, serverNow - window.opensAtMs) : 0;
  const stage: Stage = window?.stage === "final" ? "final" : "qualif";
  const bonusPct = window ? courageBonusPct(elapsedMs, stage) : 0;

  const boostedActive = (data?.markets ?? []).some((m) => m.options.some((o) => o.boosted));

  return (
    <div className={styles.screen}>
      <header className={styles.topBar}>
        <div className={styles.brandCol}>
          <div className={styles.brand}>FAMILY BATTLE</div>
          <div className={styles.liveRow}>
            <span className={styles.liveDot} />
            AO VIVO · Apostas da classificatória
          </div>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Pote da batalha</div>
            <div className={styles.potValue}>{potLine(closing.data?.pot ?? null)}</div>
          </div>
          <div className={styles.divider} />
          <div className={styles.stat}>
            <div className={styles.statLabel}>{waiting ? "Agora" : "Apostas fecham em"}</div>
            <div className={styles.clock}>
              {waiting ? waiting : window ? countdown(window.closesAtMs, nowMs) : "—"}
            </div>
          </div>
        </div>
      </header>

      {!waiting ? (
        boostedActive ? (
          <div className={styles.turboOn}>
            <div className={styles.turboHead}>
              <span className={styles.turboBolt} aria-hidden>
                ⚡
              </span>
              <div className={styles.turboLabel}>ODD TURBINADA</div>
            </div>
            <div className={styles.turboHint}>próxima turbinada a qualquer momento</div>
          </div>
        ) : (
          <div className={styles.turboOff}>
            <div className={styles.bonusCol}>
              <div className={styles.bonusTitle}>BÔNUS DE CORAGEM +{bonusPct}%</div>
              <div className={styles.bonusSub}>Quem aposta cedo ganha mais na odd travada</div>
            </div>
            <div className={styles.nextTurbo}>próxima turbinada a qualquer momento</div>
          </div>
        )
      ) : null}

      <div className={styles.markets}>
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
                    key={`${r.rank}-${r.number ?? "x"}`}
                    className={`${styles.row} ${r.boosted ? styles.rowBoosted : ""}`}
                  >
                    <div className={styles.rowLeft}>
                      <span className={styles.rank}>{r.rank}º</span>
                      <span className={styles.number}>#{r.number ?? "—"}</span>
                    </div>
                    <span className={`${styles.odd} ${r.boosted ? styles.oddBoosted : ""}`}>
                      {r.odd}
                    </span>
                  </div>
                ))}
              </div>
              <div className={styles.marketFoot}>
                <span>{m.slots > 1 ? `${m.slots} vagas` : "1 vaga"} · top 3</span>
                <span className={styles.marketTotal}>{total.toLocaleString("pt-BR")} moedas</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
