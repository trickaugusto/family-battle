// Início do participante. Versão mínima na Task 8; completada na Task 9.
export function Home({
  code,
  phase,
  participantId,
}: {
  code: string;
  phase: string;
  participantId: string;
}) {
  return (
    <main style={{ padding: 20 }}>
      <p>
        Início — evento {code}, fase {phase}, pessoa {participantId}.
      </p>
    </main>
  );
}
