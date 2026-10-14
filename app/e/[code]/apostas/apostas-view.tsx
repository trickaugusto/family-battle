"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

import { quoteOdd } from "../../../../lib/game/odds";
import { courageBanner, displayOdd, formatOdd } from "../../../../lib/ui/odds-view";
import { placeBetAction } from "../../../../lib/server/actions/battle";
import { useEventChannel } from "../../../../lib/realtime/channel";
import { useMe, useOdds, useWallet } from "../../../../lib/realtime/hooks";
import type { OddsOption } from "../../../../lib/server/read/odds";
import styles from "./apostas.module.css";

const MARKET_LABEL: Record<string, { tab: string; desc: string }> = {
  leader: { tab: "Líder", desc: "1º lugar nas notas" },
  runner_up: { tab: "Vice", desc: "2º lugar nas notas" },
  lantern: { tab: "Lanterna", desc: "Último lugar nas notas" },
  controversial: { tab: "Mais polêmico", desc: "Notas mais divididas, do 3º ao penúltimo" },
  duel: { tab: "Duelo", desc: "Quem vence a final" },
  margin: { tab: "Lavada ou apertada", desc: "Apertada = até 2 votos" },
};

const OPTION_SEED = 10;

function optionLabel(o: OddsOption): string {
  if (o.key) return o.key === "tight" ? "Apertada" : "Lavada";
  return o.dishNumber !== null ? `#${o.dishNumber}` : "?";
}

export function ApostasView({ code }: { code: string }) {
  useEventChannel(code);
  const odds = useOdds(code);
  const me = useMe(code);
  const wallet = useWallet(code);

  const [activeMarket, setActiveMarket] = useState<string | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [stake, setStake] = useState(10);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const markets = odds.data?.markets ?? [];
  const win = odds.data?.window ?? null;
  const nowMs = odds.data?.serverNowMs ?? Date.now();
  const elapsedMs = win ? nowMs - win.opensAtMs : 0;
  const banner = win ? courageBanner(elapsedMs) : null;

  const current = markets.find((m) => m.kind === activeMarket) ?? markets[0] ?? null;
  const myBetMarketIds = new Set((me.data?.bets ?? []).map((b) => b.marketId));
  const windowClosed = win ? nowMs >= win.closesAtMs : false;
  const finalBarred = win?.stage === "final" && (me.data?.isFinalist ?? false);

  if (odds.isLoading) return <main className={styles.screen}><p className={styles.closed}>Carregando odds…</p></main>;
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

  const slipOddBp = selectedOption
    ? quoteOdd({
        marketTotal,
        optionTotal: current.options.find((o) => o.optionId === selectedOption)?.stakedTotal ?? OPTION_SEED,
        slots: current.slots,
        stake,
        elapsedMs,
        boosted: current.options.find((o) => o.optionId === selectedOption)?.boosted ?? false,
      }).oddBp
    : null;
  const maxStake = Math.min(100, wallet.data?.balance ?? 100);

  const submit = (): void => {
    if (!selectedOption || slipOddBp === null) return;
    setMessage(null);
    startTransition(async () => {
      const result = await placeBetAction(code, {
        optionId: selectedOption,
        stake,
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
      setMessage("Não deu pra travar a aposta.");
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
            aria-label={`${optionLabel(o)}, odd ${formatOdd(displayOdd({ marketTotal, optionTotal: o.stakedTotal, slots: current.slots, elapsedMs, boosted: o.boosted }))}`}
            onClick={() => setSelectedOption(o.optionId)}
          >
            <span className={styles.optLabel}>{optionLabel(o)}</span>
            <span className={styles.optOdd}>
              {formatOdd(displayOdd({ marketTotal, optionTotal: o.stakedTotal, slots: current.slots, elapsedMs, boosted: o.boosted }))}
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
          <div className={styles.stepper}>
            <button type="button" aria-label="Diminuir aposta" onClick={() => setStake((s) => Math.max(10, s - 10))}>
              −
            </button>
            <span className={styles.stake}>
              {stake}
              <small>moedas · 10 a 100</small>
            </span>
            <button
              type="button"
              aria-label="Aumentar aposta"
              onClick={() => setStake((s) => Math.min(maxStake, s + 10))}
            >
              +
            </button>
          </div>
          <button type="button" className={styles.cta} disabled={pending || !selectedOption} onClick={submit}>
            {selectedOption && slipOddBp !== null
              ? `Travar aposta · paga ${Math.floor((stake * slipOddBp) / 10_000)}`
              : "Toque numa opção"}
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
