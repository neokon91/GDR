/**
 * @file Catalogo dei contenuti: mostri, incantesimi, oggetti. I file di raccolta sono JSON, dichiarano licenza e
 * attribuzione e non contengono codice.
 */
import type { IdTipo } from "./entita";
import { oggetto, lista, testo, type Dati, perNome } from "./valori";

export type Voce = {
  id: string;
  nome: string;
  genere: string;
  tipo: IdTipo;
  riga: string;
  /** Campi precompilati della nota. */
  campi: Dati;
  gioco: Dati;
  testo: string;
  raccolta: Raccolta;
};
export type Raccolta = {
  id: string;
  nome: string;
  gioco: string;
  licenza: string;
  attribuzione: string;
  /** Versione del contenuto; vuota se non dichiarata dalla raccolta. */
  edizione: string;
  file: string;
  voci: Voce[];
};

/** Legge un file di raccolta. Genera un errore descrittivo se non è valido. */
export function leggiRaccolta(json: string, file: string): Raccolta {
  let g: Dati;
  try {
    g = oggetto(JSON.parse(json));
  } catch {
    throw new Error("non è un file JSON valido");
  }
  if (g.formato !== "gdr-contenuti") throw new Error("non è un file di contenuti GDR");
  if (Number(g.versione) > 1) throw new Error("è per una versione più nuova del plugin");
  const id = testo(g.id);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error("manca un id valido");
  const r: Raccolta = {
    id,
    nome: testo(g.nome) || id,
    gioco: testo(g.gioco),
    licenza: testo(g.licenza),
    attribuzione: testo(g.attribuzione),
    edizione: testo(g.edizione),
    file,
    voci: [],
  };
  const visti = new Set<string>();
  for (const x of lista(g.voci)) {
    const v = oggetto(x),
      vid = testo(v.id),
      nome = testo(v.nome);
    if (!vid || !nome || visti.has(vid)) continue;
    visti.add(vid);
    r.voci.push({
      id: vid,
      nome,
      genere: testo(v.genere) || "Altro",
      tipo: testo(v.tipo) as IdTipo,
      riga: testo(v.riga),
      campi: oggetto(v.campi),
      gioco: oggetto(v.gioco),
      testo: testo(v.testo),
      raccolta: r,
    });
  }
  if (!r.voci.length) throw new Error("non contiene voci");
  return r;
}

/** Forma normalizzata di un nome: minuscola e senza accenti. */
export const piano = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
/** Radice di una parola senza vocale finale, per confrontare singolare e plurale. */
const radice = (w: string) => (w.length > 3 ? w.slice(0, -1).replace(/[hi]$/, "") : w);
/** Confronta due nomi ignorando il numero: «pozioni di guarigione» e «Pozione di guarigione». */
export function alPlurale(a: string, b: string): boolean {
  const [x, y] = [a, b].map((t) =>
    piano(t)
      .split(/[^\p{L}\d]+/u)
      .filter(Boolean)
      .map(radice)
      .join(" "),
  );
  return x === y;
}

/** Nome più simile a quello indicato: «capitano dei banditi» corrisponde a «Capo dei Banditi». */
export function simili(nomi: string[], scritto: string): string[] {
  // Confronta le radici, ignorando plurali e preposizioni.
  const radici = piano(scritto)
    .split(/[^\p{L}]+/u)
    .filter((x) => x.length > 2 && !/^(del|dei|degli|dell|della|delle|con|per|uno|una|gli)$/.test(x))
    .map((x) => (x.length > 4 ? x.slice(0, -1) : x));
  if (!radici.length) return [];
  const quante = (n: string) => radici.filter((r) => piano(n).includes(r)).length,
    dista = (n: string) => Math.abs(n.length - scritto.length);
  return [...new Set(nomi)].filter(quante).sort((a, b) => quante(b) - quante(a) || dista(a) - dista(b));
}

/** Voci che contengono tutte le parole cercate, con priorità a quelle il cui nome inizia con il testo. */
export function cerca(voci: Voce[], q: string, genere = "", quante = 50): Voce[] {
  const parole = piano(q).split(/\s+/).filter(Boolean),
    tutto = piano(q),
    out: [number, Voce][] = [];
  for (const v of voci) {
    if (genere && v.genere !== genere) continue;
    const nome = piano(v.nome),
      dove = `${nome} ${piano(v.riga)} ${piano(v.genere)}`;
    if (!parole.every((p) => dove.includes(p))) continue;
    out.push([nome === tutto ? 0 : nome.startsWith(tutto) ? 1 : parole.every((p) => nome.includes(p)) ? 2 : 3, v]);
  }
  return out
    .sort((a, b) => a[0] - b[0] || perNome(a[1], b[1]))
    .slice(0, quante)
    .map(([, v]) => v);
}

/**
 * Rende eseguibili i tiri contenuti in un testo: `(1d6 + 2)` e il bonus dopo «per colpire». Il dado base è definito dal
 * gioco.
 */
export function conDadi(md: string, dado = "1d20"): string {
  return md
    .replace(
      /(per colpire[^+\-\n]{0,40}?)([+-]\d+)\b/gi,
      (_, prima: string, b: string) => `${prima}\`dado: ${dado}${b}\``,
    )
    .replace(
      /(`[^`]*`)|\b(\d{1,2}d\d{1,3}(?:\s*[+-]\s*\d+)?)(?![\w])/g,
      (tutto, codice: string | undefined, f: string) => (codice ? tutto : `\`dado: ${f}\``),
    );
}

/** Completa un nome parziale se la corrispondenza è unica: «guer» diventa Guerriero. */
export function intuito(nomi: string[], scritto: string): string {
  const s = piano(scritto.trim());
  if (s.length < 2) return scritto;
  const uguale = nomi.find((n) => piano(n) === s),
    inizia = nomi.filter((n) => piano(n).startsWith(s));
  return uguale ?? (inizia.length === 1 ? inizia[0]! : scritto);
}
