import { loadServerEnv } from "../../../lib/env";
import { checkHealth } from "../../../lib/server/health";

/** Ping diário da Vercel Cron contra a pausa do Supabase Free (R3). */
export async function GET(req: Request) {
  return checkHealth(req, loadServerEnv().CRON_SECRET);
}
