import type { RankingRow } from "../server/read/auction";

export interface RichRow {
  rank: number;
  name: string;
  balance: number;
  me: boolean;
}

/**
 * "Mais ricos agora" do celular: top `size` e, se eu estiver fora dele, a
 * minha linha no fim (com a posição real).
 */
export function richList(ranking: readonly RankingRow[], meId: string | null, size = 5): RichRow[] {
  const rows = ranking.map((r, i) => ({ rank: i + 1, name: r.name, balance: r.balance, me: r.participantId === meId }));
  const top = rows.slice(0, size);
  const mine = rows.find((r) => r.me);
  return mine && mine.rank > size ? [...top, mine] : top;
}
