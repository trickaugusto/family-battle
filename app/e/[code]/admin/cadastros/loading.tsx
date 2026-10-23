import { Skeleton } from "../../../../_ui/skeleton";
import styles from "../admin.module.css";

/**
 * Skeleton no shape da própria tela de Cadastros (cabeçalho + abas +
 * cabeçalho do pool + lista de itens), pra que a navegação não caia no
 * esqueleto da home. Respeita `prefers-reduced-motion` via o <Skeleton>.
 */
export default function CadastrosLoading() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Skeleton variant="line" width="40%" height="14px" />
        <Skeleton variant="line" width="55%" height="28px" />
      </header>

      <div className={styles.tabs}>
        <Skeleton variant="line" width="110px" height="44px" />
        <Skeleton variant="line" width="118px" height="44px" />
        <Skeleton variant="line" width="100px" height="44px" />
        <Skeleton variant="line" width="100px" height="44px" />
      </div>

      <div className={styles.poolHeader}>
        <Skeleton variant="line" width="35%" height="20px" />
        <Skeleton variant="line" width="20%" height="20px" />
      </div>

      <div className={styles.form}>
        <Skeleton variant="line" height="50px" />
        <Skeleton variant="line" height="50px" />
      </div>

      <div className={styles.itemList}>
        <Skeleton variant="line" height="48px" />
        <Skeleton variant="line" height="48px" />
        <Skeleton variant="line" height="48px" />
        <Skeleton variant="line" height="48px" />
      </div>
    </main>
  );
}
