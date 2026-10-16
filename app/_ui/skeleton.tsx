import type { CSSProperties } from "react";

import styles from "./skeleton.module.css";

type SkeletonVariant = "line" | "card";

export interface SkeletonProps {
  variant?: SkeletonVariant;
  width?: string;
  height?: string;
  count?: number;
  className?: string;
}

/**
 * Placeholder de carregamento com shimmer (CSS puro, respeita
 * `prefers-reduced-motion`). `count` repete a mesma forma empilhada.
 */
export function Skeleton({
  variant = "line",
  width,
  height,
  count = 1,
  className,
}: SkeletonProps) {
  const style: CSSProperties = { width, height };
  const classes = [styles.base, styles[variant], className].filter(Boolean).join(" ");

  if (count === 1) {
    return <span className={classes} style={style} aria-hidden />;
  }

  return (
    <span className={styles.stack} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={classes} style={style} />
      ))}
    </span>
  );
}
