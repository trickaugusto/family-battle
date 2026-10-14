/**
 * Para onde a entrada leva depois do PIN certo. Quem acabou de criar o PIN vê
 * as boas-vindas ("Anote seu PIN"); quem só entrou de novo vai direto pro
 * início. A tela de boas-vindas é renderizada pelo servidor a partir da URL,
 * porque a server action que grava o cookie já re-renderiza a página — um
 * estado só no cliente seria trocado pelo início antes de aparecer.
 */

const WELCOME_PARAM = "bem-vindo";

export function afterEnterPath(code: string, created: boolean): string {
  return created ? `/e/${code}?${WELCOME_PARAM}=1` : `/e/${code}`;
}

export function isWelcome(searchParams: Record<string, string | string[] | undefined>): boolean {
  return searchParams[WELCOME_PARAM] === "1";
}
