import type { ReactNode } from "react";

export const metadata = {
  title: "Family Battle",
  description: "Hub de jogos em família — Natal 2026",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
