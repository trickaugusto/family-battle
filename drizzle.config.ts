import { defineConfig } from "drizzle-kit";

// As migrations SQL em supabase/migrations são a fonte da verdade do banco.
// Esta config serve ao Drizzle Kit apenas para introspecção/estudo; não é
// usada para gerar migrations (o Supabase CLI cuida disso).
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
