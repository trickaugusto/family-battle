"use client";

import { useEffect, useRef, useState } from "react";

import { goldAt, silverOrder } from "../../../../lib/game/sponsorship";
import { railState, silverMarquee } from "../../../../lib/ui/tv/rail";
import type { Sponsor } from "../../../../lib/server/read/sponsors";
import styles from "./chrome.module.css";

/**
 * Trilho de patrocínio da TV: um rodapé fixo de 120 px que **pertence ao
 * chrome** (a cena já encolheu pra não ficar atrás dele). Dois lados:
 *
 * - **esquerda — faixa prata:** letreiro contínuo (marquee CSS) com logo em
 *   caixa clara de 64 px (`object-fit: contain`, sem grayscale) + nome, em
 *   ordem estável por nome (`silverOrder`).
 * - **direita — slot ouro:** um patrocinador ouro por vez em rodízio de 6 s
 *   (`goldAt`, dirigido pelo relógio), logo maior + nome + slogan, com fade
 *   suave na troca.
 *
 * Sem patrocinador a mostrar, o trilho vira um convite discreto ("Sua marca
 * aqui") — o rodapé já está reservado, então um vazio pareceria quebrado.
 * `prefers-reduced-motion`: marquee parado (centrado) e troca de ouro seca.
 */
export function SponsorRail({
  golds,
  silvers,
  showGold,
}: {
  golds: readonly Sponsor[];
  silvers: readonly Sponsor[];
  /** A cena permite o slot de ouro? (false no `auction`, que tem o seu.) */
  showGold: boolean;
}) {
  const startedAt = useRef<number>(Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const tick = (): void => setElapsedMs(Date.now() - startedAt.current);
    tick();
    const id = window.setInterval(tick, 1_000);
    return () => window.clearInterval(id);
  }, []);

  const ordered = silverOrder(silvers);
  const marquee = silverMarquee(ordered);
  const gold = goldAt(golds, elapsedMs);
  const state = railState(golds, ordered, showGold);
  const goldVisible = state.hasGold && gold !== null;

  return (
    <footer className={styles.rail} aria-hidden>
      {state.hasSilver ? (
        <div className={styles.silver}>
          <span className={styles.silverTag}>PATROCÍNIO</span>
          <div className={styles.silverViewport}>
            {/* A volta é repetida até cobrir a faixa e duplicada: o segundo bloco entra sem corte na marquee. */}
            <div
              className={styles.silverTrack}
              style={{ animationDuration: `${marquee.durationSec}s` }}
            >
              {[...marquee.half, ...marquee.half].map((s, i) => (
                <span className={styles.silverItem} key={`${s.id}-${i}`}>
                  {s.logoUrl ? (
                    <span className={styles.silverLogoBox}>
                      <img src={s.logoUrl} alt="" className={styles.silverLogo} />
                    </span>
                  ) : null}
                  <span className={styles.silverName}>{s.name}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.inviteLeft}>
          <span className={styles.silverTag}>PATROCÍNIO</span>
          <span className={styles.inviteText}>Sua marca na TV da família</span>
        </div>
      )}

      {goldVisible ? (
        <aside className={styles.gold}>
          <span className={styles.goldBrand}>
            <span className={styles.goldTag}>OFERECIMENTO</span>
            {gold.logoUrl ? (
              <span className={styles.goldLogoBox}>
                {/* key força o fade quando o patrocinador troca a cada 6 s. */}
                <img key={gold.id} src={gold.logoUrl} alt="" className={styles.goldLogo} />
              </span>
            ) : null}
          </span>
          <span className={styles.goldText}>
            <span key={gold.id} className={styles.goldName}>
              {gold.name}
            </span>
            {gold.slogan ? <span className={styles.goldSlogan}>{gold.slogan}</span> : null}
          </span>
        </aside>
      ) : showGold ? (
        <aside className={styles.goldInvite}>
          <span className={styles.goldInviteTag}>OFERECIMENTO OURO</span>
          <span className={styles.inviteText}>Sua marca aqui</span>
        </aside>
      ) : null}
    </footer>
  );
}
