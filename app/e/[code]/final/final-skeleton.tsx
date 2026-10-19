import { Skeleton } from "../../../_ui/skeleton";
import styles from "./final.module.css";

/**
 * Esqueleto único da final (kicker + título + nota + os dois cartões de
 * finalista + o botão de confirmar). Usado pelo `loading.tsx` da rota e pelo
 * gate `isPending` do `FinalView`, para a tela não trocar de forma na
 * transição.
 */
export function FinalSkeleton() {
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
