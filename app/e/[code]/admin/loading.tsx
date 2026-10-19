import { Skeleton } from "../../../_ui/skeleton";
import styles from "./admin.module.css";

/**
 * Skeleton no shape do painel do organizador (cabeçalho ADMIN + card do código
 * + checklist de preparação + card "PRÓXIMA ETAPA"), pra que a navegação não
 * caia no esqueleto da home (`app/e/[code]/loading.tsx`), que tem outra forma.
 * Respeita prefers-reduced-motion via <Skeleton>.
 */
export default function AdminLoading() {
  return (
    <main className={styles.screen}>
      <header className={styles.headerRow}>
        <div>
          <Skeleton variant="line" width="48px" height="12px" />
          <Skeleton variant="line" width="160px" height="28px" />
        </div>
        <Skeleton variant="line" width="88px" height="26px" />
      </header>

      <Skeleton variant="card" height="132px" />

      <Skeleton variant="line" width="40%" height="12px" />
      <div className={styles.checklist}>
        <Skeleton variant="card" height="60px" />
        <Skeleton variant="card" height="60px" />
        <Skeleton variant="card" height="60px" />
      </div>

      <div className={styles.spacer} />

      <section className={styles.footerCard}>
        <Skeleton variant="line" width="55%" height="12px" />
        <Skeleton variant="line" width="70%" height="20px" />
        <Skeleton variant="card" height="56px" />
      </section>
    </main>
  );
}
