import type { ReactNode } from "react";

import styles from "./tv.module.css";

/**
 * Moldura da TV: viewport fixo de 1920×1080 escalado pra caber em qualquer
 * monitor (sobra nas bordas com a cor de fundo da TV, centralizado nos dois eixos, sem
 * scroll). As cenas continuam desenhadas em 1920×1080 — só o `.frame` ao redor
 * faz o escalonamento. Nada clicável (a sala não toca na TV — a única exceção é
 * o botão "Conectar esta TV" da tela de vínculo).
 */
export default function TvLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <div className={styles.viewport}>{children}</div>
    </div>
  );
}
