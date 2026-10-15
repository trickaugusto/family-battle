import Link from "next/link";

import styles from "./not-found.module.css";

/**
 * Tela 404 com a identidade do projeto. Cobre rotas inexistentes e qualquer
 * `notFound()` disparado nas páginas (código de evento inválido, acesso sem
 * permissão, etc.).
 */
export default function NotFound() {
  return (
    <main className={styles.screen}>
      <span className={styles.wordmark}>FAMILY BATTLE</span>

      <div className={styles.block}>
        <span className={styles.code}>404</span>
        <span className={styles.kicker}>Perdeu o caminho?</span>
        <h1 className={styles.title}>Essa página não existe</h1>
        <p className={styles.subtitle}>
          O link pode estar errado ou o evento já foi encerrado. Confira as 4 letras que aparecem na TV.
        </p>
      </div>

      <div className={styles.spacer} />

      <Link href="/" className={styles.primary}>
        Voltar ao início
      </Link>
    </main>
  );
}
