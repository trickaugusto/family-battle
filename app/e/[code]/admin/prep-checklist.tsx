import Link from "next/link";

import type { ChecklistRow } from "../../../../lib/ui/admin-panel-view";
import styles from "./admin.module.css";

/** Seta ">" do canvas (chevron à direita de cada linha). */
function Chevron() {
  return (
    <svg
      className={styles.chkChevron}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

/**
 * Checklist de "PREPARAÇÃO": cada linha é um atalho clicável pra tela do admin
 * correspondente (participantes/cadastros). Dot verde ✓ quando ok, rosa ! quando
 * há pendência (recolorindo também o subtítulo). Design verbatim do canvas.
 */
export function PrepChecklist({ code, rows }: { code: string; rows: ChecklistRow[] }) {
  return (
    <div className={styles.checklist}>
      {rows.map((row) => (
        <Link key={row.title} href={`/e/${code}/admin/${row.href}`} className={styles.chkRow}>
          <span className={`${styles.chkDot} ${row.ok ? styles.chkDotOk : styles.chkDotWarn}`}>
            {row.ok ? "✓" : "!"}
          </span>
          <span className={styles.chkText}>
            <span className={styles.chkTitle}>{row.title}</span>
            <span className={`${styles.chkSub} ${row.ok ? "" : styles.chkSubWarn}`}>{row.sub}</span>
          </span>
          <Chevron />
        </Link>
      ))}
    </div>
  );
}
