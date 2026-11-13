"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

import { useMe } from "../../lib/realtime/hooks";
import { adminShortcut } from "../../lib/ui/admin-shortcut";
import styles from "./admin-shortcut.module.css";

/** Balde de cache próprio: o botão não compartilha o `me` com outra tela. */
const SHORTCUT_IDENTITY = "admin-shortcut";

/** Botão fixo "Painel" em toda tela do evento, só pro admin logado. */
export function AdminShortcut() {
  const params = useParams<{ code: string }>();
  const pathname = usePathname();
  const code = params.code;
  const me = useMe(code, SHORTCUT_IDENTITY);
  const shortcut = adminShortcut({ isAdmin: me.data?.isAdmin, pathname, code });
  if (!shortcut) return null;
  return (
    <Link href={shortcut.href} className={styles.fab}>
      Painel
    </Link>
  );
}
