"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

import { tvScale } from "../../../lib/ui/tv/frame";
import styles from "./tv.module.css";

/**
 * Viewport fixo de 1920×1080 escalado pra caber na janela. A escala sai do
 * tamanho da janela em JS: CSS não converte `100vw / 1920px` em número nos
 * navegadores de TV, e um `scale()` inválido é descartado inteiro.
 */
export function TvFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const apply = (): void => {
      ref.current?.style.setProperty("--tv-scale", String(tvScale(window.innerWidth, window.innerHeight)));
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  return (
    <div className={styles.frame}>
      <div ref={ref} className={styles.viewport}>
        {children}
      </div>
    </div>
  );
}
