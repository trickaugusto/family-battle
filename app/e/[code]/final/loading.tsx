import { Skeleton } from "../../../_ui/skeleton";
import styles from "./final.module.css";

/**
 * Skeleton no shape da própria tela da final (kicker + título + nota + os dois
 * cartões de finalista + o botão de confirmar), pra que a navegação não mostre
 * o esqueleto da home. Respeita prefers-reduced-motion via <Skeleton>.
 */
export default function FinalLoading() {
  return (
    <main className={styles.screen}>
      <Skeleton variant="line" width="50%" height="14px" />
      <Skeleton variant="line" width="70%" height="28px" />
      <Skeleton variant="line" width="85%" height="14px" />
      <div className={styles.choices}>
        <Skeleton variant="card" height="180px" />
        <Skeleton variant="card" height="180px" />
      </div>
      <Skeleton variant="line" width="100%" height="58px" />
    </main>
  );
}
