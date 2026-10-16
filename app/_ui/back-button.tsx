import Link from "next/link";

import styles from "./back-button.module.css";

/** Botão "Voltar" com cara de botão (borda, fundo, área de toque de 44px). */
export function BackButton({ href, ariaLabel }: { href: string; ariaLabel: string }) {
  return (
    <Link href={href} className={styles.back} aria-label={ariaLabel}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      Voltar
    </Link>
  );
}
