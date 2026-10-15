import { Skeleton } from "../../_ui/skeleton";
import styles from "./home/home.module.css";

export default function HomeLoading() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Skeleton variant="line" width="55%" height="26px" />
        <Skeleton variant="line" width="64px" height="44px" />
      </header>
      <Skeleton variant="card" height="150px" />
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <Skeleton variant="line" width="30%" />
        <Skeleton variant="line" count={3} />
      </div>
    </main>
  );
}
