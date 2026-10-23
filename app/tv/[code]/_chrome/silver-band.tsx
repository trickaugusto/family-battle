"use client";

import { silverOrder } from "../../../../lib/game/sponsorship";
import type { Sponsor } from "../../../../lib/server/read/sponsors";
import styles from "./chrome.module.css";

/**
 * Faixa de rodapé da TV: os logos prata passando o tempo todo, em ordem
 * estável por nome (`silverOrder`) pra não pular quando a leitura recarrega.
 * Sem patrocinador prata, não renderiza nada.
 */
export function SilverBand({ silvers }: { silvers: readonly Sponsor[] }) {
  const ordered = silverOrder(silvers);
  if (ordered.length === 0) return null;

  // Duplicamos a fila pra marquee contínua (o segundo bloco entra sem corte).
  const marquee = [...ordered, ...ordered];

  return (
    <footer className={styles.silverBand} aria-hidden>
      <div className={styles.silverTrack}>
        {marquee.map((s, i) => (
          <span className={styles.silverLogo} key={`${s.id}-${i}`}>
            {s.logoUrl ? (
              <img src={s.logoUrl} alt="" className={styles.silverImg} />
            ) : (
              <span className={styles.silverName}>{s.name}</span>
            )}
          </span>
        ))}
      </div>
    </footer>
  );
}
