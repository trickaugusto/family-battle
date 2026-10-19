import QRCode from "qrcode";

/**
 * QR real da entrada, gerado como SVG no servidor (zero JS no cliente). O
 * `margin: 0` tira a borda branca que o `qrcode` põe por padrão; o cartão da
 * cena já dá o respiro em volta.
 */
export async function EntryQr({ url }: { url: string }) {
  const svg = await QRCode.toString(url, { type: "svg", margin: 0 });
  return (
    <div
      aria-label="QR code para entrar no evento"
      role="img"
      // O SVG é gerado no servidor a partir da URL do próprio evento, não de
      // entrada do usuário — não há superfície de injeção aqui.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
