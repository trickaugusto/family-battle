"use client";

import type { ComponentType } from "react";

import { useEventChannel } from "../../../lib/realtime/channel";
import { useSponsors } from "../../../lib/realtime/hooks";
import { PHASES, type Phase } from "../../../lib/game/types";
import { showsSponsorChrome, tvScene, type TvSceneName } from "../../../lib/ui/tv/scene";
import { TV_IDENTITY, type TvSceneProps } from "../../../lib/ui/tv/props";
import EntranceScene from "./scenes/entrance/entrance-scene";
import OddsScene from "./scenes/odds/odds-scene";
import FinalistsScene from "./scenes/finalists/finalists-scene";
import GrandScene from "./scenes/grand/grand-scene";
import AuctionScene from "./scenes/auction/auction-scene";
import ClosingScene from "./scenes/closing/closing-scene";
import { SilverBand } from "./_chrome/silver-band";
import { GoldCarousel } from "./_chrome/gold-carousel";
import { useWakeLock } from "./_chrome/use-wake-lock";
import styles from "./tv.module.css";

const SCENES: Record<TvSceneName, ComponentType<TvSceneProps>> = {
  entrance: EntranceScene,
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
}: {
  code: string;
  phase: string;
  revealStep: number;
}) {
  useEventChannel(code);
  useWakeLock();
  const sponsors = useSponsors(code, TV_IDENTITY);

  const scene = isPhase(phase) ? tvScene(phase) : "entrance";
  const Scene = SCENES[scene];
  const chrome = showsSponsorChrome(scene);

  return (
    <div className={styles.stage}>
      <Scene code={code} identity={TV_IDENTITY} phase={phase} revealStep={revealStep} />
      {chrome ? (
        <>
          <GoldCarousel golds={sponsors.data?.golds ?? []} />
          <SilverBand silvers={sponsors.data?.silvers ?? []} />
        </>
      ) : null}
    </div>
  );
}
