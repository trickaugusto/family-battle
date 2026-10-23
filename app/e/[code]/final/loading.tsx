import { FinalSkeleton } from "./final-skeleton";

/**
 * Skeleton no shape da própria tela da final, pra que a navegação não mostre o
 * esqueleto da home. Mesma forma do gate `isPending` do `FinalView`.
 */
export default function FinalLoading() {
  return <FinalSkeleton />;
}
