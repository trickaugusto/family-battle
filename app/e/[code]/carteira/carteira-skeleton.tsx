import { Skeleton } from "../../../_ui/skeleton";
import styles from "./carteira.module.css";

/**
 * Esqueleto único da carteira (cabeçalho + cartão de saldo + nav de filtros +
 * linhas do extrato). Usado tanto pelo `loading.tsx` da rota quanto pelo gate
 * `isPending` do `CarteiraView`, para a tela não trocar de forma na transição:
 * um só skeleton, não uma cascata de três.
 */
export function CarteiraSkeleton() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Skeleton variant="line" width="40px" height="40px" />
        <Skeleton variant="line" width="55%" height="14px" />
      </header>

      <Skeleton variant="card" height="128px" />

      <nav className={styles.filters}>
        <Skeleton variant="line" height="34px" />
        <Skeleton variant="line" height="34px" />
        <Skeleton variant="line" height="34px" />
      </nav>

      <ul className={styles.ledger}>
        <li className={styles.row}>
          <Skeleton variant="line" width="60%" height="15px" />
          <Skeleton variant="line" width="48px" height="20px" />
        </li>
        <li className={styles.row}>
          <Skeleton variant="line" width="50%" height="15px" />
          <Skeleton variant="line" width="48px" height="20px" />
        </li>
        <li className={styles.row}>
          <Skeleton variant="line" width="65%" height="15px" />
          <Skeleton variant="line" width="48px" height="20px" />
        </li>
      </ul>
    </main>
  );
}
