import { BP, COURAGE_CUTOFFS_MS, courageBonusPct, quoteOdd } from "../game/odds";
import type { Stage } from "../game/types";

/** Pontos-base → "2,61x" (2 casas, vírgula). */
export function formatOdd(oddBp: number): string {
  return `${(oddBp / BP).toFixed(2).replace(".", ",")}x`;
}

export interface DisplayOddInput {
  marketTotal: number;
  optionTotal: number;
  slots: number;
  elapsedMs: number;
  boosted: boolean;
  /** Fase da aposta; a final comprime a janela do bônus de coragem. */
  stage?: Stage;
  /** Oscilação do intervalo atual vinda do servidor (D19). */
  driftPct?: number;
}

/** Odd exibida na grade: a fórmula pura com `stake = 0` (seção 6.1). */
export function displayOdd(input: DisplayOddInput): number {
  return quoteOdd({ ...input, stake: 0 }).oddBp;
}

/**
 * Feedback preventivo no cliente: só deixa travar a aposta se o saldo é
 * conhecido e cobre o stake. O servidor segue sendo a autoridade (a server
 * action revalida saldo/odds); isto só evita a tentativa que falharia.
 */
export function canPlaceBet({ stake, balance }: { stake: number; balance: number | null }): boolean {
  return balance !== null && stake <= balance;
}

export interface CourageBanner {
  pct: 10 | 20 | 30;
  dropsInMs: number;
}

/**
 * Bônus de coragem ativo e quanto falta pra cair de faixa, ou null depois da
 * última faixa. A final usa cortes mais curtos (metade da classificatória).
 */
export function courageBanner(elapsedMs: number, stage: Stage = "qualif"): CourageBanner | null {
  const pct = courageBonusPct(elapsedMs, stage);
  if (pct === 0) return null;
  const [first, second, third] = COURAGE_CUTOFFS_MS[stage];
  const boundaryMs = pct === 30 ? first : pct === 20 ? second : third;
  return { pct, dropsInMs: boundaryMs - elapsedMs };
}

export interface SlipOddInput extends DisplayOddInput {
  /** Stake que a pessoa vai apostar. */
  stake: number;
}

export interface SlipOddComparison {
  /** Odd da grade, antes da sua aposta (fórmula pura com stake = 0). */
  listOddBp: number;
  /** Odd já com a sua aposta somada ao pote e à opção (pari-mutuel). */
  stakedOddBp: number;
}

/**
 * As duas odds que o slip mostra lado a lado. O mercado é pari-mutuel: a sua
 * aposta entra no pote e na opção, então a odd que você trava é quase sempre
 * menor que a da grade — quanto mais você põe numa opção pequena, menor fica.
 * Deixa isso explícito ("Odd agora X → com a sua aposta Y") sem mudar a conta.
 */
export function slipOddComparison(input: SlipOddInput): SlipOddComparison {
  const { stake, ...rest } = input;
  return {
    listOddBp: quoteOdd({ ...rest, stake: 0 }).oddBp,
    stakedOddBp: quoteOdd({ ...rest, stake }).oddBp,
  };
}

/**
 * Mensagem de erro do slip quando o servidor recusa a aposta, traduzindo o
 * `reason` (ver `BetError` em `lib/game/bet-rules`) pro motivo em português.
 * Sem reason conhecido, cai no genérico.
 */
export function betReasonText(reason: string): string {
  switch (reason) {
    case "insufficient_balance":
      return "Saldo insuficiente pra essa aposta.";
    case "window_closed":
    case "window_not_open":
      return "A janela de apostas fechou.";
    case "already_bet":
      return "Você já tem um bilhete nesse mercado.";
    case "finalist_cannot_bet_final":
      return "Finalista não aposta na final.";
    case "admin_cannot_bet":
      return "O organizador não aposta.";
    case "stake_out_of_range":
    case "invalid_stake":
      return "Aposte entre 10 e 100 moedas.";
    default:
      return "Não deu pra travar a aposta.";
  }
}
