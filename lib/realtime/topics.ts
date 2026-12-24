/**
 * Mapa puro tópico→queries do modelo "aviso + recarga" (spec §5). O servidor
 * emite só o tópico do que mudou; o cliente recarrega as queries listadas aqui.
 * Sem I/O: testável isolado.
 */

/** Queries do dia do evento mantidas pelo TanStack Query (uma por route handler). */
export const QUERY_KEYS = [
  "odds",
  "wallet",
  "votes",
  "me",
  "reveal",
  "tasting",
  "checkin",
  "auction",
  "showcase",
  "gifts",
  "sponsors",
  "closing",
] as const;

export type QueryKey = (typeof QUERY_KEYS)[number];

/** Tópicos de aviso do canal Broadcast `event:{code}`. */
export type RealtimeTopic =
  | "phase"
  | "bets"
  | "wallet"
  | "votes"
  | "people"
  | "auction"
  | "sponsors";

const MAP: Record<RealtimeTopic, readonly QueryKey[]> = {
  // Fase/reveal_step mudou: dado liberado por fase não gera outro aviso, então
  // recarrega tudo.
  phase: QUERY_KEYS,
  // Uma aposta mexe nas odds e no meu bilhete.
  bets: ["odds", "me"],
  // Lançamento no ledger: só a carteira.
  wallet: ["wallet"],
  // Questionário/voto enviado: o contador e a tela de degustação. A foto do
  // prato também sai por este aviso, então recarrega a lista de pratos do
  // admin (fotos no sorteio fechado e no check-in).
  votes: ["votes", "tasting", "checkin"],
  // Check-in de prato mexe na lista do painel; gente nova entra no "Quem
  // levou?" do leiloeiro (o ranking vem na leitura do leilão).
  people: ["checkin", "auction"],
  // Venda, sem lance, registro, vitrine e cadastro de presentes: martelo,
  // vitrine, painel de presentes, o saldo (venda/compra mexem nele) e o
  // encerramento (contagem e presente mais caro).
  auction: ["auction", "showcase", "gifts", "wallet", "closing"],
  // Patrocinador cadastrado, pago ou com logo novo: só a lista de patrocínio
  // (a TV e o celular leem dela pro chrome e pro oferecimento master), e o
  // encerramento, que mostra quem banca cada troféu.
  sponsors: ["sponsors", "closing"],
};

/** Queries a invalidar quando chega um aviso de `topic`. */
export function queryKeysForTopic(topic: RealtimeTopic): QueryKey[] {
  return [...MAP[topic]];
}

/** Avisos que fazem uma tela server-rendered se refazer (`router.refresh()`). */
export const DEFAULT_REFRESH_ON: readonly RealtimeTopic[] = ["phase"];

/**
 * A TV também se refaz quando alguém entra: a lista "JÁ ENTRARAM" da cena de
 * entrada é montada no servidor e só assim acompanha a recepção.
 */
export const TV_REFRESH_ON: readonly RealtimeTopic[] = ["phase", "people"];

export function shouldRefreshPage(topic: RealtimeTopic, refreshOn: readonly RealtimeTopic[]): boolean {
  return refreshOn.includes(topic);
}

/**
 * Aviso depois de entrar com PIN: só quem **criou** o PIN muda a lista de
 * quem já entrou. Entrar de novo noutro aparelho não muda nada.
 */
export function noticeAfterEnter(result: { ok: boolean; created?: boolean }): RealtimeTopic | null {
  return result.ok && result.created ? "people" : null;
}
