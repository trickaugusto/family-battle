import { Skeleton } from "../../../_ui/skeleton";
import styles from "./leilao.module.css";

/**
 * Esqueleto único do leilão (cabeçalho com voltar + pílula de saldo + kicker,
 * cartão do martelo e linhas das listas). Usado pelo `loading.tsx` da rota e
 * pelo gate `isPending` do `AuctionView`, para a tela não trocar de forma na
 * transição.
 */
export function AuctionSkeleton() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.topRow}>
          <Skeleton variant="line" width="44px" height="44px" />
          <Skeleton variant="line" width="96px" height="44px" />
        </div>
        <Skeleton variant="line" width="55%" height="14px" />
      </header>

      <Skeleton variant="card" height="150px" />
      <Skeleton variant="line" height="52px" />
      <Skeleton variant="card" height="120px" />
    </main>
  );
}
