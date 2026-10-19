"use client";

import type { TvSceneProps } from "../../../../../lib/ui/tv/props";

/**
 * Cena `entrance` da TV — placeholder do contrato de arquivos do Plano 7, que
 * mostra qual cena o shell escolheu enquanto a de verdade não chega. Quem
 * implementa é o worker dono desta pasta (ver o plano em
 * docs/superpowers/plans/2026-10-19-tv-patrocinio-trofeus.md).
 */
export default function EntranceScene({ phase }: TvSceneProps) {
  return <p>cena entrance · fase {phase}</p>;
}
