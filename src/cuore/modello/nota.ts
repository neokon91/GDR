/** @file Composizione di una nota: proprietà iniziali e blocchi. */
import { stringify } from "yaml";
import { rendi } from "../modelli";
import { testo, type Dati } from "../valori";
import type { Tipo } from "./tipi";

/** Proprietà iniziali di una nota del tipo. */
export const allaNascita = (tipo: Tipo, mondo: string): Dati =>
  Object.fromEntries(Object.entries(tipo.nasce).map(([k, v]) => [k, typeof v === "string" ? rendi(v, { mondo }) : v]));
const FENCE = "```";
const CON_BLOCCO = ["sessione", "scontro", "tabella"];
/** Indica se manca il blocco della scheda. */
export const senzaScheda = (nota: string, tipo: string): boolean =>
  !nota.includes(`${FENCE}gdr-${CON_BLOCCO.includes(tipo) ? tipo : "scheda"}`);
/** Assegna un tipo a una nota esistente, aggiungendo proprietà, scheda e collegamenti. Il contenuto resta invariato. */
export function conTipo(nota: string, tipo: Tipo, mondo = ""): string {
  const m = /^---\n([\s\S]*?)\n?---\n?/.exec(nota);
  const proprieta = (m?.[1] ?? "").split("\n").filter((r) => r && !/^tipo:/.test(r));
  const corpo = nota.slice(m?.[0].length ?? 0).trim();
  const gia = new Set(proprieta.map((r) => /^([^\s:]+):/.exec(r)?.[1]));
  const nuove = Object.entries(allaNascita(tipo, mondo)).filter(([k]) => !gia.has(k));
  const nate = nuove.length ? stringify(Object.fromEntries(nuove)).trimEnd().split("\n") : [];
  const testa = ["---", `tipo: ${tipo.id}`, ...nate, ...proprieta, "---", "", ""].join("\n");
  const blocco = (nome: string) => (corpo.includes(`${FENCE}gdr-${nome}`) ? "" : `${FENCE}gdr-${nome}\n${FENCE}\n`);
  if (CON_BLOCCO.includes(tipo.id)) return `${testa}${blocco(tipo.id)}\n${corpo}\n`;
  return `${testa}${blocco("scheda")}\n${corpo}\n\n${tipo.uno && !tipo.voce ? "" : blocco("legami")}`;
}

const virgolette = (s: string) => JSON.stringify(s);
/**
 * Contenuto di una nota nuova: proprietà, scheda, spazio per il testo e collegamenti. La riga vuota iniziale è
 * necessaria perché Obsidian vi colloca il cursore; su un blocco ne mostrerebbe il codice.
 */
export function notaNuova(tipo: Tipo, props: Dati = {}, corpo = ""): string {
  const fm = [`tipo: ${tipo.id}`];
  for (const [k, v] of Object.entries(props)) {
    if (Array.isArray(v) && !v.some((x) => x && typeof x === "object")) {
      if (v.length) fm.push(`${k}:`, ...v.map((x) => `  - ${virgolette(String(x))}`));
    } else if (v && typeof v === "object") {
      if (Object.keys(v).length) fm.push(stringify({ [k]: v }, { lineWidth: 0 }).trimEnd());
    } else if (typeof v === "number" || typeof v === "boolean") fm.push(`${k}: ${v}`);
    else if (testo(v)) fm.push(`${k}: ${virgolette(testo(v))}`);
  }
  if (CON_BLOCCO.includes(tipo.id)) return `---\n${fm.join("\n")}\n---\n\n\`\`\`gdr-${tipo.id}\n${corpo}\`\`\`\n\n`;
  return `---\n${fm.join("\n")}\n---\n\n\`\`\`gdr-scheda\n\`\`\`\n\n${corpo}\n${tipo.uno && !tipo.voce ? "" : "\n```gdr-legami\n```\n"}`;
}
