import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";

// Carrega .env.local para os testes de integração (DATABASE_URL etc.).
loadEnv({ path: ".env.local" });

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    include: ["tests/**/*.test.ts"],
  },
});
