/**
 * Extrai um artboard do canvas `Family Battle — Natal 2026.html` pra um
 * arquivo legível em `.artboards/`. O canvas tem 7,3 MB e guarda cada
 * artboard duas vezes comprimido, então ninguém deve abri-lo direto.
 *
 *   npm run artboard -- "TV · Leilão"
 *   npm run artboard -- --list
 *
 * O arquivo gerado é o template do artboard (o markup com os
 * `{{placeholders}}`), que é o que serve de referência pra implementar a tela.
 */

import { gunzipSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const CANVAS = "Family Battle — Natal 2026.html";
const OUT_DIR = ".artboards";

/** Títulos → uuid, lidos das `<iframe>` do próprio canvas. */
function boardIndex(canvas: string): Map<string, string> {
  const index = new Map<string, string>();
  const re = /about:blank#([0-9a-f-]{36})\\" title=\\"([^"\\]+)\\"/g;
  for (const m of canvas.matchAll(re)) index.set(m[2]!, m[1]!);
  return index;
}

/** O HTML do artboard, que o canvas guarda em gzip+base64. */
function inflate(canvas: string, uuid: string): string {
  const key = `"${uuid}":{"mime":"text/html","compressed":true,"data":"`;
  const start = canvas.indexOf(key);
  if (start < 0) throw new Error(`artboard ${uuid} não está no canvas`);
  const from = start + key.length;
  const end = canvas.indexOf('"', from);
  return gunzipSync(Buffer.from(canvas.slice(from, end), "base64")).toString("utf8");
}

/**
 * Dentro do HTML do artboard, o markup da tela fica num
 * `<script type="__bundler/template">` com as aspas e as barras escapadas.
 */
function template(html: string): string {
  const m = /<script type="__bundler\/template">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error("o artboard não tem template do bundler");
  return m[1]!
    .replace(/\\u002F/g, "/")
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\")
    .trim()
    .replace(/^"|"$/g, "");
}

function slug(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function main(): void {
  const title = process.argv.slice(2).join(" ").trim();
  const canvas = readFileSync(CANVAS, "utf8");
  const index = boardIndex(canvas);

  if (!title || title === "--list") {
    console.log([...index.keys()].sort().join("\n"));
    return;
  }

  const uuid = index.get(title);
  if (!uuid) {
    throw new Error(`artboard "${title}" não existe. Use --list pra ver os títulos.`);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const out = join(OUT_DIR, `${slug(title)}.html`);
  writeFileSync(out, template(inflate(canvas, uuid)), "utf8");
  console.log(out);
}

try {
  main();
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
