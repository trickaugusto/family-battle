import { Skeleton } from "../../../_ui/skeleton";
import styles from "./pix.module.css";

/**
 * Esqueleto no shape da própria tela do Pix (voltar + título + subtítulo +
 * caixa do código + a pilha de botões), para a navegação não herdar o skeleton
 * da home. Só formas; respeita `prefers-reduced-motion` via <Skeleton>.
 */
export default function PixLoading() {
  return (
    <main className={styles.screen}>
      <Skeleton variant="line" width="24px" height="24px" />
      <Skeleton variant="line" width="80%" height="34px" />
      <Skeleton variant="line" width="90%" height="40px" />

      <Skeleton variant="card" height="110px" />

      <div className={styles.stack}>
        <Skeleton variant="line" height="60px" />
        <Skeleton variant="line" height="56px" />
        <Skeleton variant="line" width="70%" height="18px" />
      </div>
    </main>
  );
}
