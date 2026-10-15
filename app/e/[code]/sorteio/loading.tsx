import { Skeleton } from "../../../_ui/skeleton";
import styles from "./sorteio.module.css";

export default function SorteioLoading() {
  return (
    <main className={styles.screen}>
      <Skeleton variant="line" width="40%" height="22px" />
      <Skeleton variant="line" width="80%" />
      <Skeleton variant="card" />
      <Skeleton variant="card" />
      <div className={styles.stack}>
        <Skeleton variant="line" height="58px" />
      </div>
    </main>
  );
}
