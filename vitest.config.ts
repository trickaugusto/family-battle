import { fileURLToPath } from "node:url";

import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";

// Carrega .env.local para os testes de integração (DATABASE_URL etc.).
loadEnv({ path: ".env.local" });

export default defineConfig({
  resolve: {
    alias: {
      // `server-only` lança fora do runtime do Next; nos testes vira no-op.
      "server-only": fileURLToPath(new URL("./tests/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    globals: false,
    include: ["tests/**/*.test.ts"],
    // Testes de integração compartilham um único banco Postgres local.
    // Rodar os arquivos em série evita que o truncate de um arquivo
    // interfira nas inserções de outro.
    fileParallelism: false,
    // Os 5s do padrão são apertados pra este projeto: os testes de integração
    // fazem signup no Auth, semeiam fixture e (em `tests/rls`) varrem todas as
    // tabelas públicas × 2 clientes, tudo em ida-e-volta sequencial contra o
    // Postgres no Docker. Isolados são rápidos (~1,5s o `tests/rls` inteiro),
    // mas na suíte completa — ~115 arquivos, um worker por arquivo — um teste
    // chega a 6s+ e estourava o teto, com o arquivo que falha mudando de
    // rodada pra rodada. Vermelho aleatório ensina a ignorar vermelho, então
    // o teto subiu pra 20s (≈3x o pior caso medido) em vez de ficar na borda.
    // `hookTimeout` sobe junto porque 44 arquivos semeiam em beforeAll/Each.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
