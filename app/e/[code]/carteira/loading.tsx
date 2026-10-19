import { CarteiraSkeleton } from "./carteira-skeleton";

/**
 * Esqueleto no shape da própria carteira, para a navegação não herdar o
 * skeleton da home. Mesma forma usada no gate `isPending` do `CarteiraView`,
 * para não aparecer uma cascata de skeletons diferentes.
 */
export default function CarteiraLoading() {
  return <CarteiraSkeleton />;
}
