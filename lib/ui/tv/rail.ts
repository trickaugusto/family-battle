import type { TvSceneName } from "./scene";

/**
 * Lógica pura do trilho de patrocínio da TV (o chrome do rodapé). Decide a
 * altura que a cena pode ocupar quando o trilho está ligado e o que o trilho
 * mostra (ouro, prata, os dois ou um convite discreto). Sem I/O; testada em
 * `tests/ui/tv-rail-view.test.ts`.
 *
 * O trilho é um rodapé fixo que **pertence ao chrome**: a cena encolhe pra não
 * ficar escondida atrás dele. Nas duas revelações (`finalists`/`grand`) o
 * chrome some e a cena volta a 1080 px — isso é decidido por `showsSponsorChrome`
 * (`./scene.ts`), não aqui.
 */

/** Altura do trilho de patrocínio no rodapé da TV (px, em 1920×1080). */
export const RAIL_HEIGHT_PX = 120;

/** Altura total da moldura da TV. */
const STAGE_HEIGHT_PX = 1080;

/**
 * Altura útil da cena: 1080 menos o trilho quando o chrome está ligado, 1080
 * cheio quando desligado (revelações). A cena lê isto por uma CSS var.
 */
export function sceneHeightPx(chromeOn: boolean): number {
  return chromeOn ? STAGE_HEIGHT_PX - RAIL_HEIGHT_PX : STAGE_HEIGHT_PX;
}

/**
 * Se o slot de ouro do trilho aparece nesta cena. No `auction` **não**: a
 * própria cena já tem o cartão "PATROCÍNIO OURO" na barra lateral (fiel ao
 * artboard), então o slot do trilho duplicaria o ouro. Em todas as outras
 * cenas de chrome o trilho é o único lar do rodízio ouro.
 */
export function railShowsGold(scene: TvSceneName): boolean {
  return scene !== "auction";
}

/** O que o trilho mostra: patrocínio de verdade ou o convite discreto. */
export interface RailSlot {
  kind: "sponsored" | "invite";
  hasGold: boolean;
  hasSilver: boolean;
}

/**
 * Decide o conteúdo do trilho a partir dos patrocinadores pagos e de a cena
 * permitir o ouro (`showGold`). O slot de ouro só conta se houver ouro **e** a
 * cena permitir; o marquee prata conta sempre que houver prata. Sem nada a
 * mostrar, o trilho cai no convite discreto ("Sua marca aqui") em vez de sumir
 * — a faixa de rodapé fica reservada de qualquer jeito (a cena já encolheu),
 * então um rodapé vazio pareceria quebrado; o convite preenche com elegância.
 */
export function railState<G, S>(
  golds: readonly G[],
  silvers: readonly S[],
  showGold: boolean,
): RailSlot {
  const hasGold = showGold && golds.length > 0;
  const hasSilver = silvers.length > 0;
  return {
    kind: hasGold || hasSilver ? "sponsored" : "invite",
    hasGold,
    hasSilver,
  };
}
