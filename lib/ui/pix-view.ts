/**
 * Helpers puros da tela do Pix. O payload Pix e o número do WhatsApp vêm do
 * servidor (segredos em `.env.local`); aqui só montamos textos.
 */

/** Texto que vai pro clipboard quando a pessoa copia o código. */
export function pixCopyText(payload: string): string {
  return payload;
}

/** Mensagem pré-preenchida pro comprovante no WhatsApp do organizador (D10). */
export function receiptMessage(name: string, eventName: string): string {
  return `Oi! Segue o comprovante da inscrição de ${name} no ${eventName}.`;
}
