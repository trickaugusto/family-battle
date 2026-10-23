import { headers } from "next/headers";

import type { Role } from "../../../../../lib/game/types";
import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import type { SponsorsRead } from "../../../../../lib/server/read/sponsors";
import type { TvSceneProps } from "../../../../../lib/ui/tv/props";
import { entryUrl, joinedLine, rosterMarks } from "../../../../../lib/ui/tv/entrance-view";
import { EntryQr } from "./qr";
import styles from "./entrance.module.css";

type RosterRow = { participant_id: string; name: string; role: Role; has_pin: boolean };

/**
 * Origem do QR: `NEXT_PUBLIC_SITE_URL` quando definida (produção), senão
 * reconstruída dos headers `x-forwarded-proto`/`host` (dev e preview).
 */
async function resolveOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured;
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

/**
 * Patrocinador de cota `entrance` pela rota de leitura (Task 5 do coordenador).
 * Programado contra o tipo `SponsorsRead`: enquanto a rota não existe no
 * worktree, a chamada falha e o selo some — isso é esperado, não é bug da cena.
 */
async function loadEntranceSponsor(origin: string, code: string): Promise<SponsorsRead["entrance"]> {
  try {
    const res = await fetch(`${origin}/api/e/${code}/sponsors`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as SponsorsRead;
    return data.entrance;
  } catch {
    return null;
  }
}

/**
 * Cena `entrance` da TV (do `setup` ao `checkin`): QR real pro cadastro,
 * selo do patrocinador de cota `entrance`, código de 4 letras gigante como
 * alternativa, e a lista "JÁ ENTRARAM" com o contador.
 *
 * É um Server Component: o QR nasce como SVG no servidor (zero JS no cliente)
 * e o roster vem da função `event_roster(p_code)` pela RLS (`createSessionClient`),
 * como as outras leituras do app.
 */
export default async function EntranceScene({ code }: TvSceneProps) {
  const client = await createSessionClient();
  const origin = await resolveOrigin();
  const entrance = await loadEntranceSponsor(origin, code);

  const roster = ((await client.rpc("event_roster", { p_code: code })).data ?? []) as RosterRow[];
  const marks = rosterMarks(
    roster.map((r) => ({ name: r.name, role: r.role, hasPin: r.has_pin })),
  );
  const joined = marks.filter((m) => m.mark === "✓").length;
  const url = entryUrl(origin, code);

  return (
    <div className={styles.screen}>
      <header className={styles.topBar}>
        <div className={styles.brand}>FAMILY BATTLE</div>
        <div className={styles.season}>Natal 2026</div>
      </header>

      <div className={styles.body}>
        <div className={styles.qrColumn}>
          <div className={styles.qrCard}>
            <EntryQr url={url} />
          </div>
          {entrance ? (
            <div className={styles.sponsorSeal}>
              <div className={styles.sponsorLogo}>
                {entrance.logoUrl ? (
                  <img
                    className={styles.sponsorLogoImg}
                    src={entrance.logoUrl}
                    alt={entrance.name}
                  />
                ) : (
                  <span className={styles.sponsorLogoEmpty}>[logo]</span>
                )}
              </div>
              <div className={styles.sponsorText}>
                <div className={styles.sponsorKicker}>A ENTRADA É UM OFERECIMENTO DE</div>
                <div className={styles.sponsorName}>{entrance.name}</div>
              </div>
            </div>
          ) : null}
        </div>

        <div className={styles.callColumn}>
          <div className={styles.callHead}>
            <div className={styles.callKicker}>TODO MUNDO PRO CELULAR</div>
            <h1 className={styles.callTitle}>Aponte a câmera pro QR</h1>
            <div className={styles.codeRow}>
              sem câmera? use o código
              <span className={styles.code}>{code}</span>
            </div>
          </div>

          <div className={styles.joinedCard}>
            <div className={styles.joinedHead}>
              <div className={styles.joinedKicker}>JÁ ENTRARAM</div>
              <div className={styles.joinedCount}>
                {joined} <span className={styles.joinedTotal}>de {marks.length}</span>
              </div>
            </div>
            <p className={styles.srOnly}>{joinedLine(joined, marks.length)}</p>
            <div className={styles.roster}>
              {marks.map((m) => (
                <div
                  key={m.name}
                  className={`${styles.rosterChip} ${m.mark ? styles.rosterChipIn : ""}`}
                >
                  <span>{m.name}</span>
                  <span className={styles.rosterMark}>{m.mark || "…"}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
