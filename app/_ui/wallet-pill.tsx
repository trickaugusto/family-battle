import Link from "next/link";

import { walletPillView } from "../../lib/ui/wallet-pill-view";
import styles from "./wallet-pill.module.css";

/** Pílula do saldo que leva à carteira, com borda e seta pra parecer tocável. */
export function WalletPill({ code, balance }: { code: string; balance: number | null }) {
  const view = walletPillView(balance);
  return (
    <Link href={`/e/${code}/carteira`} className={styles.pill} aria-label={view.ariaLabel}>
      <span aria-hidden="true">◉</span>
      {view.value}
      <span className={styles.chevron} aria-hidden="true">
        ›
      </span>
    </Link>
  );
}
