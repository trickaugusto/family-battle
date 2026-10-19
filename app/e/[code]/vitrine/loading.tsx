import { Skeleton } from "../../../_ui/skeleton";
import styles from "./vitrine.module.css";

/**
 * Esqueleto próprio da vitrine (cabeçalho com voltar + pílula de saldo +
 * título, nav de abas e os cartões dos anúncios), para a navegação não cair no
 * skeleton da home. Espelha o shape que o `ShowcaseView` mostra enquanto
 * `isPending`: cabeçalho e abas fixos, só o conteúdo em skeleton.
 */
export default function VitrineLoading() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.topRow}>
          <Skeleton variant="line" width="44px" height="44px" />
          <Skeleton variant="line" width="96px" height="44px" />
        </div>
        <div className={styles.titleBlock}>
          <Skeleton variant="line" width="40%" height="14px" />
          <Skeleton variant="line" width="70%" height="28px" />
        </div>
      </header>

      <nav className={styles.tabs}>
        <Skeleton variant="line" height="44px" />
        <Skeleton variant="line" height="44px" />
      </nav>

      <Skeleton variant="card" count={3} />
    </main>
  );
}
