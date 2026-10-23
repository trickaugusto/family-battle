"use client";

import styles from "./entry.module.css";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "erase"] as const;

export function PinPad({
  onDigit,
  onErase,
  disabled = false,
}: {
  onDigit: (d: string) => void;
  onErase: () => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.keypad}>
      {KEYS.map((k, i) => {
        if (k === "") {
          return <span key={i} className={`${styles.key} ${styles.keyEmpty}`} aria-hidden />;
        }
        if (k === "erase") {
          return (
            <button
              key={i}
              type="button"
              className={styles.key}
              aria-label="Apagar"
              onClick={onErase}
              disabled={disabled}
            >
              ⌫
            </button>
          );
        }
        return (
          <button
            key={i}
            type="button"
            className={styles.key}
            aria-label={`Número ${k}`}
            onClick={() => onDigit(k)}
            disabled={disabled}
          >
            {k}
          </button>
        );
      })}
    </div>
  );
}
