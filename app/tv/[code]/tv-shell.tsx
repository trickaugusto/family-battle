"use client";

import type { ComponentType, ReactNode } from "react";

import { useEventChannel } from "../../../lib/realtime/channel";
import { TV_REFRESH_ON } from "../../../lib/realtime/topics";
import { useSponsors } from "../../../lib/realtime/hooks";
import { PHASES, type Phase } from "../../../lib/game/types";
import { showsSponsorChrome, tvScene, type TvSceneName } from "../../../lib/ui/tv/scene";
import { TV_IDENTITY, type TvSceneProps } from "../../../lib/ui/tv/props";
import OddsScene from "./scenes/odds/odds-scene";
import FinalistsScene from "./scenes/finalists/finalists-scene";
import GrandScene from "./scenes/grand/grand-scene";
import AuctionScene from "./scenes/auction/auction-scene";
import ClosingScene from "./scenes/closing/closing-scene";
import { SilverBand } from "./_chrome/silver-band";
import { GoldCarousel } from "./_chrome/gold-carousel";
import { useWakeLock } from "./_chrome/use-wake-lock";
import styles from "./tv.module.css";

/**
 * Cenas client. A `entrance` é Server Component (QR em SVG e roster gerados
 * no servidor, zero JS), então não pode ser importada daqui: chega pronta pelo
 * slot `entrance`, renderizada pelo `page.tsx`.
 */
const SCENES: Record<Exclude<TvSceneName, "entrance">, ComponentType<TvSceneProps>> = {
  odds: OddsScene,
  finalists: FinalistsScene,
  grand: GrandScene,
  auction: AuctionScene,
  closing: ClosingScene,
};

function isPhase(value: string): value is Phase {
  return (PHASES as readonly string[]).includes(value);
}

/**
 * Shell da TV: assina o canal do evento (recarrega as leituras e dá
 * `router.refresh()` na troca de fase, trazendo a fase nova do servidor),
 * mantém a tela acesa e escolhe a cena pela fase. O chrome de patrocínio
 * (faixa prata + carrossel ouro) some nas duas revelações (spec §6.11).
 */
export function TvShell({
  code,
  phase,
  revealStep,
  entrance,
}: {
  code: string;
  phase: string;
  revealStep: number;
  /** Cena de entrada já renderizada no servidor. */
  entrance: ReactNode;
}) {
  useEventChannel(code, TV_REFRESH_ON);
  useWakeLock();
  const sponsors = useSponsors(code, TV_IDENTITY);

  const scene = isPhase(phase) ? tvScene(phase) : "entrance";
  const chrome = showsSponsorChrome(scene);
  const Scene = scene === "entrance" ? null : SCENES[scene];

  return (
    <div className={styles.stage}>
      {Scene ? <Scene code={code} identity={TV_IDENTITY} phase={phase} revealStep={revealStep} /> : entrance}
      {chrome ? (
        <>
          <GoldCarousel golds={sponsors.data?.golds ?? []} />
          <SilverBand silvers={sponsors.data?.silvers ?? []} />
        </>
      ) : null}
    </div>
  );
}
