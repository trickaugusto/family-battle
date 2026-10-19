import { Skeleton } from "../../../_ui/skeleton";
import styles from "./degustacao.module.css";

/**
 * Skeleton no shape do próprio questionário de degustação (header + grade de
 * pratos + cabeçalho do prato + perguntas com escala + CTA), pra que a
 * navegação não caia no esqueleto da home. Respeita `prefers-reduced-motion`
 * via o próprio <Skeleton>.
 */
export default function DegustacaoLoading() {
  return (
    <main className={styles.screen}>
      <div className={styles.header}>
        <Skeleton variant="line" width="45%" height="14px" />
        <Skeleton variant="line" width="30%" height="14px" />
      </div>

      <div className={styles.nav}>
        <Skeleton variant="card" />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
      </div>

      <div className={styles.dishHeader}>
        <Skeleton variant="line" width="55%" height="46px" />
        <Skeleton variant="line" width="20%" height="46px" />
      </div>

      <div className={styles.question}>
        <Skeleton variant="line" width="70%" />
        <Skeleton variant="line" height="44px" />
      </div>
      <div className={styles.question}>
        <Skeleton variant="line" width="70%" />
        <Skeleton variant="line" height="44px" />
      </div>
      <div className={styles.question}>
        <Skeleton variant="line" width="70%" />
        <Skeleton variant="line" height="44px" />
      </div>

      <Skeleton variant="line" height="58px" />
    </main>
  );
}
