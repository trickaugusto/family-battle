/**
 * Relógio da TV ancorado no servidor: o instante do servidor na última leitura
 * mais o tempo local decorrido desde que ela chegou. Assim o cronômetro anda a
 * cada tick local (1 s), sem esperar o próximo polling. Nunca volta no tempo.
 */
export function serverClockNow(serverNowMs: number, receivedAtMs: number, localNowMs: number): number {
  return serverNowMs + Math.max(0, localNowMs - receivedAtMs);
}
