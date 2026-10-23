/**
 * Contrato das cenas da TV. O shell (`app/tv/[code]/tv-shell.tsx`) escolhe a
 * cena pela fase e passa estas props; cada cena é um client component que
 * busca o que precisa pelos hooks do Realtime (`useOdds`, `useAuction`,
 * `useReveal`, `useSponsors`, `useClosing`).
 *
 * `identity` é o balde de cache do TanStack Query (`personKey`). A TV não tem
 * participante, então o shell passa `TV_IDENTITY` — por isso ela nunca
 * compartilha cache com a tela de uma pessoa no mesmo navegador.
 */

export const TV_IDENTITY = "tv";

export interface TvSceneProps {
  /** Código de 4 letras do evento. */
  code: string;
  /** Balde de cache das queries (sempre `TV_IDENTITY` na TV). */
  identity: string;
  /** Fase atual, pra cena que muda de texto dentro da mesma cena. */
  phase: string;
  /** Sub-passo das revelações (`events.reveal_step`). */
  revealStep: number;
}
