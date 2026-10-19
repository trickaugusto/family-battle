import { Skeleton } from "../../../_ui/skeleton";
import styles from "./apostas.module.css";

/**
 * Skeleton no shape da própria tela de apostas (cabeçalho + abas de mercado +
 * grade de opções + bilhete), pra que a navegação não mostre o esqueleto da
 * home. Respeita prefers-reduced-motion via <Skeleton>.
 */
export default function ApostasLoading() {
  return (
    <main className={styles.screen}>
      <div className={styles.header}>
        <Skeleton variant="line" width="45%" height="14px" />
        <Skeleton variant="line" width="64px" height="26px" />
      </div>
      <Skeleton variant="line" width="100%" height="44px" />
      <Skeleton variant="line" width="70%" height="14px" />
      <div className={styles.grid}>
        <Skeleton variant="card" height="84px" />
        <Skeleton variant="card" height="84px" />
        <Skeleton variant="card" height="84px" />
        <Skeleton variant="card" height="84px" />
      </div>
      <Skeleton variant="card" height="180px" />
    </main>
  );
}
