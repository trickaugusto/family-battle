"use client";

import { useState, useTransition } from "react";

import {
  addDessertAction,
  addIngredientAction,
  removeDessertAction,
  removeIngredientAction,
} from "../../../../../lib/server/actions/pools";
import type { PoolItem } from "../../../../../lib/server/pools/read";
import styles from "../admin.module.css";

export function DessertForm({ code, items }: { code: string; items: PoolItem[] }) {
  const [name, setName] = useState("");
  const [recipe, setRecipe] = useState("");
  const [pending, startTransition] = useTransition();

  function add(): void {
    if (!name.trim()) return;
    startTransition(async () => {
      const result = await addDessertAction(code, {
        name,
        recipeText: recipe.trim() ? recipe : undefined,
      });
      if (result.ok) {
        setName("");
        setRecipe("");
      }
    });
  }

  function remove(id: string): void {
    startTransition(async () => {
      await removeDessertAction(code, { id });
    });
  }

  return (
    <>
      <div className={styles.form}>
        <input
          className={styles.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome, ex: Torta de nozes"
          maxLength={40}
        />
        <input
          className={styles.input}
          value={recipe}
          onChange={(e) => setRecipe(e.target.value)}
          placeholder="Link ou texto da receita sugerida"
        />
        <button type="button" className={styles.addButton} disabled={pending} onClick={add}>
          Adicionar
        </button>
      </div>
      <ItemList items={items} pending={pending} onRemove={remove} />
    </>
  );
}

export function IngredientForm({ code, items }: { code: string; items: PoolItem[] }) {
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();

  function add(): void {
    if (!name.trim()) return;
    startTransition(async () => {
      const result = await addIngredientAction(code, { name });
      if (result.ok) setName("");
    });
  }

  function remove(id: string): void {
    startTransition(async () => {
      await removeIngredientAction(code, { id });
    });
  }

  return (
    <>
      <div className={styles.form}>
        <input
          className={styles.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: Cardamomo"
          maxLength={40}
        />
        <button type="button" className={styles.addButton} disabled={pending} onClick={add}>
          Adicionar
        </button>
      </div>
      <ItemList items={items} pending={pending} onRemove={remove} />
    </>
  );
}

function ItemList({
  items,
  pending,
  onRemove,
}: {
  items: PoolItem[];
  pending: boolean;
  onRemove: (id: string) => void;
}) {
  return (
    <div className={styles.itemList}>
      {items.map((item) => (
        <div key={item.id} className={`${styles.item} ${item.status === "drawn" ? styles.itemDrawn : ""}`}>
          <span>{item.name}</span>
          {item.status === "available" ? (
            <button
              type="button"
              className={styles.removeItem}
              disabled={pending}
              onClick={() => onRemove(item.id)}
            >
              Remover
            </button>
          ) : (
            <span className={styles.itemDrawn}>sorteada</span>
          )}
        </div>
      ))}
    </div>
  );
}
