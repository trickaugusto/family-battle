import styles from "./button-spinner.module.css";

/** Classe de feedback (transição suave + leve `:active`) para botões de ação. */
export const actionButtonClass = styles.action;

/**
 * Spinner pequeno em CSS puro para o estado ocupado de um botão. Herda a cor do
 * texto do botão (`currentColor`) e some sob `prefers-reduced-motion`.
 */
export function ButtonSpinner() {
  return <span className={styles.spinner} aria-hidden />;
}
