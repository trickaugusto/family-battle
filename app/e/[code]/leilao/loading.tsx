import { AuctionSkeleton } from "./leilao-skeleton";

/**
 * Esqueleto próprio do leilão, para a navegação não cair no skeleton da home
 * (forma errada). Mesma forma do gate `isPending` do `AuctionView`.
 */
export default function LeilaoLoading() {
  return <AuctionSkeleton />;
}
