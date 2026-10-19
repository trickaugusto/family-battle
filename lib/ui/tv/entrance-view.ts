/**
 * Cena `entrance` da TV (lógica derivada pura). A cena mostra o QR real
 * (SVG gerado no servidor), o selo do patrocinador de cota `entrance` e a
 * lista "JÁ ENTRARAM". Estas funções não têm I/O e são testadas em
 * `tests/ui/tv-entrance-view.test.ts`.
 */

/** Entrada de uma pessoa do roster, como vem de `event_roster(p_code)`. */
export interface RosterMember {
  name: string;
  role: string;
  hasPin: boolean;
}

/** Linha da lista "JÁ ENTRARAM": nome e selo de quem já criou o PIN. */
export interface RosterMark {
  name: string;
  mark: "✓" | "";
}

/**
 * URL de entrada pro QR (`${origin}/e/${code}`), sem duplicar a barra quando a
 * origem já termina em `/`.
 */
export function entryUrl(origin: string, code: string): string {
  const base = origin.endsWith("/") ? origin.slice(0, -1) : origin;
  return `${base}/e/${code}`;
}

/** Contador "JÁ ENTRARAM" ("{joined} de {total}"). */
export function joinedLine(joined: number, total: number): string {
  return `${joined} de ${total}`;
}

/**
 * Lista "JÁ ENTRARAM": o admin fica de fora (não é convidado da festa),
 * ordem alfabética por nome, e um ✓ pra quem já criou o PIN.
 */
export function rosterMarks(roster: readonly RosterMember[]): RosterMark[] {
  return roster
    .filter((p) => p.role !== "admin")
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((p) => ({ name: p.name, mark: p.hasPin ? "✓" : "" }));
}
