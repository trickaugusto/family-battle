/** Espera depois da última tecla antes de salvar "O que tinha dentro?". */
export const NAME_AUTOSAVE_MS = 800;

export type NameStatus = "idle" | "saving" | "saved" | "error";

/** Mesma limpeza do servidor (`registerGift`): apara e junta espaços. */
const clean = (raw: string): string => raw.trim().replace(/\s+/g, " ");

/**
 * Nome a salvar agora, ou null: vazio, igual ao já salvo ou presente
 * anunciado (o servidor recusa mudar o nome de quem está na vitrine).
 */
export function nameToSave(draft: string, saved: string | null, listed: boolean): string | null {
  if (listed) return null;
  const name = clean(draft);
  if (name.length === 0) return null;
  if (name === clean(saved ?? "")) return null;
  return name;
}

/** Texto discreto do estado do salvamento automático. */
export function nameStatusText(status: NameStatus): string | null {
  switch (status) {
    case "saving":
      return "Salvando…";
    case "saved":
      return "Salvo ✓";
    case "error":
      return "Não deu pra salvar. Tente de novo.";
    default:
      return null;
  }
}
