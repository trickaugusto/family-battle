import { shuffle, type Rng } from "./rng";
import type { GuessPosition } from "./scoring";
import { compareIds } from "./stats";

export interface TastingNumber {
  dishId: string;
  tastingNumber: number;
}

/**
 * Sorteia os números da degustação (permutação de 1..n) entre os pratos
 * confirmados. Os ids são ordenados antes, então a mesma semente repete o
 * resultado independentemente da ordem de entrada.
 */
export function assignTastingNumbers(dishIds: readonly string[], rng: Rng): TastingNumber[] {
  const ordered = [...dishIds].sort(compareIds);
  const numbers = shuffle(
    ordered.map((_, i) => i + 1),
    rng,
  );
  return ordered.map((dishId, i) => ({ dishId, tastingNumber: numbers[i] as number }));
}

export interface GuessOptions {
  options: [string, string, string, string];
  correctPosition: GuessPosition;
}

const normalize = (name: string): string => name.trim().toLowerCase();

/** Nomes errados distintos (por trim + minúsculas), na grafia da 1ª ocorrência. */
function distinctWrongNames(correctName: string, allNames: readonly string[]): string[] {
  const correct = normalize(correctName);
  const seen = new Map<string, string>();
  for (const name of allNames) {
    const key = normalize(name);
    if (key !== "" && key !== correct && !seen.has(key)) seen.set(key, name.trim());
  }
  return [...seen.entries()].sort(([a], [b]) => compareIds(a, b)).map(([, name]) => name);
}

/**
 * As 4 opções do palpite: a certa mais 3 sorteadas entre todos os
 * ingredientes do jogo (inclusive de outros pratos), embaralhadas.
 */
export function guessOptions(correctName: string, allNames: readonly string[], rng: Rng): GuessOptions {
  const wrong = distinctWrongNames(correctName, allNames);
  if (wrong.length < 3) {
    throw new Error(`palpite precisa de 3 ingredientes errados distintos; há ${wrong.length}`);
  }
  const correct = correctName.trim();
  const picked = shuffle(wrong, rng).slice(0, 3);
  const options = shuffle([correct, ...picked], rng) as GuessOptions["options"];
  const correctPosition = (options.indexOf(correct) + 1) as GuessPosition;
  return { options, correctPosition };
}
