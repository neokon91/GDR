// CATALOGO: contenuti pronti (mostri, incantesimi, oggetti) che stanno fuori dal mondo finché non servono.
// Un file di contenuti è JSON, dichiara licenza e attribuzione, e non contiene codice.
import { oggetto, lista, testo, type Dati } from "./valori";

export type Voce = {
  id: string;
  nome: string;
  genere: string;
  tipo: string;
  riga: string;
  /** Campi del mondo che la nota avrà già scritti. */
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
  /** Cambia quando cambia il contenuto; vuota per le raccolte che non la dicono. */
  edizione: string;
  file: string;
  voci: Voce[];
};

/** Legge un file di contenuti; lancia un errore leggibile se non lo è. */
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
      tipo: testo(v.tipo),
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

/** Il nome confrontabile: minuscolo e senza accenti. */
export const piano = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Le voci che contengono ogni parola cercata, prima quelle il cui nome comincia così. */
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
    .sort((a, b) => a[0] - b[0] || a[1].nome.localeCompare(b[1].nome))
    .slice(0, quante)
    .map(([, v]) => v);
}

/** Rende tirabili i dadi di un testo: `(1d6 + 2)` e il bonus dopo «per colpire». Il dado base lo dice il gioco. */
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
