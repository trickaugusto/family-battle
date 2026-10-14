import type { Role } from "../game/types";
import { roleLabel } from "./home-view";

export interface AdminRow {
  participantId: string;
  name: string;
  role: Role;
  paid: boolean;
  hasPin: boolean;
  devices: number;
}

export interface Summary {
  people: number;
  cooks: number;
  paid: number;
  joined: number;
}

/** Contagens do cabeçalho: pessoas, cozinheiros, pagos e quem já entrou. */
export function summarize(rows: AdminRow[]): Summary {
  const cooks = rows.filter((r) => r.role === "cook");
  return {
    people: rows.length,
    cooks: cooks.length,
    paid: cooks.filter((r) => r.paid).length,
    joined: rows.filter((r) => r.hasPin).length,
  };
}

/** Sub-linha da pessoa: papel · entrou/ainda não · N aparelho(s). */
export function rowSubline(row: AdminRow): string {
  const joined = row.hasPin ? "entrou" : "ainda não entrou";
  const unit = row.devices === 1 ? "aparelho" : "aparelhos";
  return `${roleLabel(row.role)} · ${joined} · ${row.devices} ${unit}`;
}
