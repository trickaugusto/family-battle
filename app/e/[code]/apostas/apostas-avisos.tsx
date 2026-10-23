"use client";

import type { CourageBanner } from "../../../../lib/ui/odds-view";
import styles from "./apostas.module.css";

export interface ApostasAvisosProps {
  banner: CourageBanner | null;
  /** Aviso curto de turbinada nova, ou null quando não há nenhuma recém-entrada. */
  turboNotice: string | null;
}

/**
 * Avisos do topo: o bônus de coragem ativo (com o quanto falta pra cair) e, por
 * alguns segundos, "Odd turbinada na opção #N!" quando entra uma turbinada nova
 * (D19). A animação de entrada respeita prefers-reduced-motion no CSS.
 */
export function ApostasAvisos({ banner, turboNotice }: ApostasAvisosProps) {
  return (
    <>
      {banner ? (
        <div className={styles.courage}>
          <span>Bônus de coragem +{banner.pct}%</span>
          <span>cai em {Math.max(0, Math.ceil(banner.dropsInMs / 1000))}s</span>
        </div>
      ) : null}
      {turboNotice ? (
        <div className={styles.turboNotice} role="status">
          {turboNotice}
        </div>
      ) : null}
    </>
  );
}
