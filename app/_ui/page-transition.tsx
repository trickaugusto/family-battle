import type { ReactNode } from "react";

import styles from "./page-transition.module.css";

/**
 * Transição de entrada por rota (fade + leve subida, ~180ms). Montado num
 * `template.tsx`, que remonta a cada navegação e reinicia a animação CSS.
 * Respeita `prefers-reduced-motion`.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <div className={styles.enter}>{children}</div>;
}
