"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import styles from "../admin.module.css";

export interface CadastrosTab {
  id: string;
  label: string;
}

/**
 * Fileira de abas dos Cadastros. A fileira rola na horizontal (o CSS cuida
 * disso) e, ao abrir, garante que a aba ativa fique visível — se ela estiver
 * fora da área visível (telas estreitas), rola até ela. Não é botão de ação:
 * é navegação por `<Link>`, sem spinner nem `aria-busy`.
 */
export function CadastrosTabs({
  basePath,
  tabs,
  active,
}: {
  basePath: string;
  tabs: readonly CadastrosTab[];
  active: string;
}) {
  const activeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [active]);

  return (
    <div className={styles.tabs}>
      {tabs.map((t) => (
        <Link
          key={t.id}
          ref={t.id === active ? activeRef : undefined}
          href={`${basePath}?aba=${t.id}`}
          className={`${styles.tab} ${t.id === active ? styles.tabOn : ""}`}
          aria-current={t.id === active ? "page" : undefined}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
