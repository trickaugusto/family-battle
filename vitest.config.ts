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
  },
});
