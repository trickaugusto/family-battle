import type { ReactNode } from "react";

import styles from "./tv.module.css";

/**
 * Moldura da TV: viewport fixo de 1920×1080, fundo do tema, sem scroll e sem
 * nada clicável (a sala não toca na TV — a única exceção é o botão "Conectar
 * esta TV" da tela de vínculo).
 */
export default function TvLayout({ children }: { children: ReactNode }) {
  return <div className={styles.viewport}>{children}</div>;
}
