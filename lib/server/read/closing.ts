import "server-only";

import type { AwardKind } from "../../game/awards";

/**
 * Encerramento (regras de negócio § Encerramento): ranking de diversão,
 * troféus oficiais com o patrocinador que bancou, saldo final de todo mundo e
 * o pote em dinheiro (`splitPot`, só exibido — o pagamento é por Pix).
 */

export interface AwardRow {
  kind: AwardKind;
  /** Nome oficial do troféu ("Paladar de ouro"). */
  title: string;
  winnerName: string | null;
  sponsorName: string | null;
  prizeText: string | null;
}

export interface ClosingGift {
  number: number;
  price: number;
  buyerName: string;
  /** O que era, se o comprador registrou. */
  openedName: string | null;
  photoUrl: string | null;
}

export interface ClosingBalance {
  participantId: string;
  name: string;
  balance: number;
}

export interface ClosingRead {
  phase: string;
  counts: { sold: number; resales: number };
  richest: { name: string; balance: number } | null;
  poorest: { name: string; balance: number } | null;
  topGift: ClosingGift | null;
  awards: AwardRow[];
  balances: ClosingBalance[];
  /** Null com menos de 2 cozinheiros pagos (não há pote a dividir). */
  pot: { potCents: number; firstCents: number; secondCents: number } | null;
}

// A função de leitura (`readClosing`) entra na Task 8 do Plano 7, já implementada e
// testada. Esta task declara só os tipos, que é o que as pistas de UI
// precisam pra compilar em paralelo com a espinha do servidor.
