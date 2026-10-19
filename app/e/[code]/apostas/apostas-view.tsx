"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

import type { Stage } from "../../../../lib/game/types";
import {
  betReasonText,
  canPlaceBet,
  courageBanner,
  displayOdd,
  formatOdd,
  slipOddComparison,
} from "../../../../lib/ui/odds-view";
import { canStartBet, stepStake } from "../../../../lib/ui/stake-stepper";
import { MARKET_LABEL, optionLabel } from "../../../../lib/ui/bet-ticket-view";
import { actionButtonClass, ButtonSpinner } from "../../../_ui/button-spinner";
import { Skeleton } from "../../../_ui/skeleton";
import { apostasCtaState } from "./apostas-cta";
import { placeBetAction } from "../../../../lib/server/actions/battle";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useMe, useOdds, useWallet } from "../../../../lib/realtime/hooks";
import styles from "./apostas.module.css";

const OPTION_SEED = 10;

export function ApostasView({ code, participantId }: { code: string; participantId: string }) {
  useEventChannel(code);
  const odds = useOdds(code, participantId);
  const me = useMe(code, participantId);
  const wallet = useWallet(code, participantId);

  const [activeMarket, setActiveMarket] = useState<string | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [stake, setStake] = useState(10);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const markets = odds.data?.markets ?? [];
  const win = odds.data?.window ?? null;
  const stage: Stage = win?.stage === "final" ? "final" : "qualif";
  const nowMs = odds.data?.serverNowMs ?? Date.now();
  const elapsedMs = win ? nowMs - win.opensAtMs : 0;
  const banner = win ? courageBanner(elapsedMs, stage) : null;

  const current = markets.find((m) => m.kind === activeMarket) ?? markets[0] ?? null;
  const myBetMarketIds = new Set((me.data?.bets ?? []).map((b) => b.marketId));
  const windowClosed = win ? nowMs >= win.closesAtMs : false;
  const finalBarred = win?.stage === "final" && (me.data?.isFinalist ?? false);

  // Espera o dado da pessoa atual (odds + meu bilhete + carteira) antes de
  // renderizar, pra que uma troca de pessoa nunca mostre o estado de outra.
  if (odds.isPending || me.isPending || wallet.isPending) {
    return (
      <main className={styles.screen}>
        <Skeleton variant="line" width="60%" height="20px" />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
      </main>
    );
  }
  if (!current) return <main className={styles.screen}><p className={styles.closed}>Nenhum mercado aberto.</p></main>;

  if (finalBarred) {
    return (
      <main className={styles.screen}>
        <span className={styles.kicker}>GRANDE FINAL · APOSTAS</span>
        <p className={styles.closed}>Você é finalista: não aposta na final. Boa sorte no duelo!</p>
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  if (windowClosed) {
    return (
      <main className={styles.screen}>
        <span className={styles.kicker}>APOSTAS FECHADAS</span>
        <p className={styles.closed}>A janela de apostas encerrou. Agora é com a revelação.</p>
        <Link href={`/e/${code}`} className={styles.back}>Voltar ao início</Link>
      </main>
    );
  }

  const marketTotal = current.options.reduce((s, o) => s + o.stakedTotal, 0) || OPTION_SEED;
  const alreadyBet = myBetMarketIds.has(current.marketId);

  const balance = wallet.data?.balance ?? null;
  const canBet = canStartBet(balance);
  // Mantém o stake dentro da faixa quando o saldo muda (ex.: depois de apostar).
  const safeStake = stepStake({ current: stake, delta: 0, balance });
  const selectedOpt = selectedOption ? current.options.find((o) => o.optionId === selectedOption) ?? null : null;
  const slipOdds = selectedOpt
    ? slipOddComparison({
        marketTotal,
        optionTotal: selectedOpt.stakedTotal || OPTION_SEED,
        slots: current.slots,
        stake: safeStake,
        elapsedMs,
        boosted: selectedOpt.boosted,
        stage,
      })
    : null;
  // A odd que trava (e vai como expectedOddBp) é a já com a sua aposta — igual ao servidor.
  const slipOddBp = slipOdds?.stakedOddBp ?? null;
  const insufficient = !canBet || !canPlaceBet({ stake: safeStake, balance });
  const cta = apostasCtaState({ pending, selectedOption, insufficient, slipOddBp, stake: safeStake });

  const submit = (): void => {
    if (!selectedOption || slipOddBp === null || !canBet) return;
    setMessage(null);
    startTransition(async () => {
      const result = await placeBetAction(code, {
        optionId: selectedOption,
        stake: safeStake,
        expectedOddBp: slipOddBp,
        idempotencyKey: crypto.randomUUID(),
      });
      if (result.ok) {
        setSelectedOption(null);
        void odds.refetch();
        void me.refetch();
        void wallet.refetch();
        return;
      }
      if (result.reason === "reconfirm") {
        setMessage(`A odd mudou para ${formatOdd(result.oddBp)}. Confirme de novo.`);
        void odds.refetch();
        return;
      }
      setMessage(betReasonText(result.reason));
    });
  };

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.kicker}>
          {win?.stage === "final" ? "GRANDE FINAL · APOSTAS" : "CLASSIFICATÓRIA · APOSTAS"}
        </span>
        <span className={styles.balance}>◉ {wallet.data?.balance ?? "—"}</span>
      </header>

      {banner ? (
        <div className={styles.courage}>
          <span>Bônus de coragem +{banner.pct}%</span>
          <span>cai em {Math.max(0, Math.ceil(banner.dropsInMs / 1000))}s</span>
        </div>
      ) : null}

      <nav className={styles.tabs}>
        {markets.map((m) => (
          <button
            key={m.marketId}
            type="button"
            className={`${styles.tab} ${m.kind === current.kind ? styles.tabActive : ""}`}
            onClick={() => {
              setActiveMarket(m.kind);
              setSelectedOption(null);
            }}
          >
            {MARKET_LABEL[m.kind]?.tab ?? m.kind}
            {myBetMarketIds.has(m.marketId) ? " ✓" : ""}
          </button>
        ))}
      </nav>

      <p className={styles.desc}>{MARKET_LABEL[current.kind]?.desc ?? ""}</p>

      <div className={styles.grid}>
        {current.options.map((o) => (
          <button
            key={o.optionId}
            type="button"
            disabled={alreadyBet}
            className={`${styles.optCard} ${selectedOption === o.optionId ? styles.optSelected : ""} ${o.boosted ? styles.optBoosted : ""}`}
            aria-label={`${optionLabel(o)}, odd ${formatOdd(displayOdd({ marketTotal, optionTotal: o.stakedTotal, slots: current.slots, elapsedMs, boosted: o.boosted, stage }))}`}
            onClick={() => setSelectedOption(o.optionId)}
          >
            <span className={styles.optLabel}>{optionLabel(o)}</span>
            <span className={styles.optOdd}>
              {formatOdd(displayOdd({ marketTotal, optionTotal: o.stakedTotal, slots: current.slots, elapsedMs, boosted: o.boosted, stage }))}
            </span>
            {o.boosted ? <span className={styles.turbo}>TURBO</span> : null}
          </button>
        ))}
      </div>

      {alreadyBet ? (
        <div className={styles.ticket}>
          <span className={styles.ticketKicker}>BILHETE TRAVADO</span>
          <p className={styles.ticketNote}>1 opção por mercado. Não dá pra trocar nem cancelar.</p>
        </div>
      ) : (
        <div className={styles.slip}>
          <div className={styles.slipTop}>
            <span>{selectedOption ? "Odd já com a sua aposta e o bônus" : "Escolha uma opção"}</span>
            <span className={styles.slipOdd}>{slipOddBp !== null ? formatOdd(slipOddBp) : "—"}</span>
          </div>
          {slipOdds ? (
            <div className={styles.slipExplain}>
              <span className={styles.slipCompare}>
                Odd agora {formatOdd(slipOdds.listOddBp)} → com a sua aposta {formatOdd(slipOdds.stakedOddBp)}
              </span>
              <span className={styles.slipHint}>
                Sua aposta entra no pote; quanto mais você põe, menor a sua odd.
              </span>
            </div>
          ) : null}
          <div className={styles.stepper}>
            <button
              type="button"
              aria-label="Diminuir aposta"
              onClick={() => setStake((s) => stepStake({ current: s, delta: -10, balance }))}
            >
              −
            </button>
            <span className={styles.stake}>
              {safeStake}
              <small>moedas · 10 a 100</small>
            </span>
            <button
              type="button"
              aria-label="Aumentar aposta"
              onClick={() => setStake((s) => stepStake({ current: s, delta: 10, balance }))}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className={`${styles.cta} ${actionButtonClass}`}
            disabled={cta.disabled}
            aria-busy={cta.busy}
            onClick={submit}
          >
            {cta.label}
            {cta.busy ? <ButtonSpinner /> : null}
          </button>
        </div>
      )}

      {message ? <p className={styles.message}>{message}</p> : null}
      <Link href={`/e/${code}`} className={styles.back}>
        Voltar ao início
      </Link>
    </main>
  );
}
