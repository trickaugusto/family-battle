"use client";

import { useEffect, useRef, useState } from "react";

import type { Phase } from "../../../../lib/game/types";
import { MASTER_SECONDS } from "../../../../lib/ui/master-moment";
import { tvMasterFor } from "../../../../lib/ui/tv/master-view";
import type { Sponsor } from "../../../../lib/server/read/sponsors";
import styles from "./tv-master.module.css";

/**
 * Oferecimento master em tela cheia na TV, na troca de fase (~5 s). Rodízio e
 * exceções (nada nas aberturas de aposta) vêm de `tvMasterFor`, as mesmas
 * regras do celular. A fase vista fica numa ref: o primeiro render com
 * patrocinadores carregados conta como "primeira visita".
 */
export function TvMaster({
  phase,
  masters,
}: {
  phase: Phase;
  /** `undefined` enquanto a leitura de patrocínio não chegou. */
  masters: readonly Sponsor[] | undefined;
}) {
  const lastSeen = useRef<Phase | null>(null);
  const [shown, setShown] = useState<{ phase: Phase; master: Sponsor } | null>(null);

  useEffect(() => {
    if (masters === undefined) return;
    const master = tvMasterFor({ phase, lastSeenPhase: lastSeen.current, masters });
    lastSeen.current = phase;
    if (master) setShown({ phase, master });
  }, [phase, masters]);

  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(null), MASTER_SECONDS * 1_000);
    return () => window.clearTimeout(id);
  }, [shown]);

  if (!shown) return null;
  const { master } = shown;
  return (
    <div className={styles.layer} role="status" aria-label="Patrocínio master" key={shown.phase}>
      <span className={styles.kicker}>
        {shown.phase === "grand_reveal" || shown.phase === "final_voting"
          ? "A FINAL É UM OFERECIMENTO DE"
          : "ESTE MOMENTO É UM OFERECIMENTO DE"}
      </span>
      <div className={styles.logo}>
        {master.logoUrl ? <img src={master.logoUrl} alt="" className={styles.logoImg} /> : null}
      </div>
      <h2 className={styles.name}>{master.name}</h2>
      {master.slogan ? <p className={styles.slogan}>{master.slogan}</p> : null}
      <div className={styles.bar} aria-hidden>
        <div className={styles.barFill} />
      </div>
    </div>
  );
}
