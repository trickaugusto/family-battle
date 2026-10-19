import { buttonState } from "../../../../lib/ui/button-state";

/**
 * Rótulo do botão "Copiar código Pix" conforme o flag `copied` (ligado por 2s
 * após a escrita no clipboard). Deriva o texto pelo mesmo `buttonState` dos
 * demais botões de ação — só para centralizar a troca de rótulo, não o estado
 * ocupado: a escrita no clipboard é instantânea, então não há nada "em voo"
 * (sem spinner, sem aria-busy). O `disabled` que o buttonState computa é
 * intencionalmente ignorado na view, porque re-copiar deve continuar possível.
 */
export function copyButtonLabel(copied: boolean): string {
  return buttonState({
    pending: copied,
    idleLabel: "Copiar código Pix",
    pendingLabel: "Código copiado",
  }).label;
}
