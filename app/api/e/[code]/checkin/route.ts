import { NextResponse } from "next/server";

import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../../lib/server/session";
import { readCheckinDishes } from "../../../../../lib/server/read/checkin";

/** Lista de pratos pro check-in (só admin; serve a tela do painel). */
export async function GET() {
  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const dishes = await readCheckinDishes(authUid);
  return NextResponse.json({ dishes });
}
