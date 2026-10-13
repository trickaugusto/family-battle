import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";

// Carrega .env.local para os testes de integração (DATABASE_URL etc.).
loadEnv({ path: ".env.local" });

export default defineConfig({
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
