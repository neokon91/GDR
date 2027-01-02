/** @file Individuazione degli elementi mancanti necessari al gioco. */
import { CHIUSE, FINITE } from "./avventure";
import { nonCePiu } from "./conseguenze";
import { INDIZI, leggiRighe } from "./meccaniche";
import { inCorso, prossimo, type Orologio } from "./tempo";
import { pieno, testo, type Dati } from "./valori";

/** Nota con le relazioni: identificatore, direzione e tipo della nota collegata. */
export type Guardata = {
  tipo: string;
  fm: Dati;
  orologio: Orologio | null;
  legami: { id: string; inversa: boolean; tipo: string }[];
  /** Numero di indizi citati; i collegamenti ad altri tipi sono esclusi. */
  indizi: (testo: string) => number;
  /** Il gioco definisce valori per il tipo, ma la nota ne è priva. */
  senzaNumeri?: boolean;
  /** Scene dell'avventura prive di accesso. */
  isolate?: number;
};
const ABITATI = ["insediamento", "quartiere", "edificio", "dungeon", "rovina"];

type Regola = [titolo: string, manca: (n: Guardata) => boolean];
const genere = (n: Guardata) => testo(n.fm.genere);
const ha = (n: Guardata, id: string, inversa = false, tipi?: string[]) =>
  n.legami.some((l) => l.id === id && l.inversa === inversa && (!tipi || tipi.includes(l.tipo)));
const aperta = (n: Guardata) => n.tipo === "missione" && !CHIUSE.includes(testo(n.fm.status));

const REGOLE: Regola[] = [
  ["Orologi senza prossimo passo", (n) => !!n.orologio && inCorso(n.orologio) && !prossimo(n.orologio, n.fm)],
  [
    "Antagonisti senza piano",
    (n) => n.tipo === "personaggio" && genere(n) === "antagonista" && !pieno(n.fm.piano) && !pieno(n.fm.prossima_mossa),
  ],
  ["Fazioni senza obiettivo", (n) => n.tipo === "fazione" && !pieno(n.fm.obiettivo)],
  [
    "Avventure senza missioni",
    (n) => n.tipo === "avventura" && !FINITE.includes(testo(n.fm.stato)) && !ha(n, "avventura", true, ["missione"]),
  ],
  ["Avventure con scene a cui non porta nessun indizio", (n) => (n.isolate ?? 0) > 0],
  ["Missioni senza committente", (n) => aperta(n) && !ha(n, "affidata_da")],
  [
    "Rivelazioni con meno di tre indizi",
    (n) =>
      aperta(n) &&
      n.fm.aperto !== true &&
      leggiRighe(n.fm.rivelazioni).some((r) => !r.fatta && n.indizi(r.testo) < INDIZI),
  ],
  [
    "Indagini con meno di tre indizi",
    // Gli indizi sono contati per ogni rivelazione; con soluzione aperta il controllo non si applica.
    (n) =>
      !leggiRighe(n.fm.rivelazioni).length &&
      n.fm.aperto !== true &&
      aperta(n) &&
      genere(n) === "indagine" &&
      n.legami.filter((l) => l.id === "porta_a" && l.inversa).length < INDIZI,
  ],
  [
    "Segreti con meno di tre indizi",
    (n) =>
      n.tipo === "segreto" &&
      n.fm.svelato !== true &&
      n.legami.filter((l) => l.id === "porta_a" && l.inversa).length < INDIZI,
  ],
  ["Indizi senza destinazione", (n) => n.tipo === "indizio" && !ha(n, "porta_a")],
  [
    "Luoghi senza abitanti",
    (n) =>
      n.tipo === "luogo" &&
      ABITATI.includes(genere(n)) &&
      !ha(n, "si_trova_in", true, ["personaggio", "creatura", "fazione"]) &&
      !ha(n, "ha_sede_in", true) &&
      // Una città divisa in quartieri ha gli abitanti nei quartieri.
      !ha(n, "si_trova_in", true, ["luogo"]),
  ],
  [
    "Senza i numeri del gioco",
    (n) =>
      n.senzaNumeri === true &&
      (["creatura", "pericolo"].includes(n.tipo) || ["antagonista", "giocante"].includes(genere(n))),
  ],
  [
    "Note senza legami",
    (n) =>
      !["mondo", "sessione", "scontro", "tabella", "indizio"].includes(n.tipo) &&
      !n.legami.length &&
      genere(n) !== "giocante",
  ],
];

/** Esclude i regni importati non ancora coinvolti nel gioco. */
const IN_GIOCO = ["personaggio", "creatura", "missione", "avventura", "evento", "segreto", "sessione"];
const lontana = (n: Guardata) => pieno(n.fm.azgaar) && !n.legami.some((l) => IN_GIOCO.includes(l.tipo));

/** Note incomplete per ogni regola. Ogni nota compare una sola volta, sotto la mancanza più rilevante. */
export function lacune<T extends Guardata>(note: T[]): { titolo: string; note: T[] }[] {
  const viste = new Set<T>();
  return REGOLE.map(([titolo, manca]) => {
    const sue = note.filter((n) => !viste.has(n) && !lontana(n) && !nonCePiu(n.fm.stato) && manca(n));
    for (const n of sue) viste.add(n);
    return { titolo, note: sue };
  }).filter((x) => x.note.length);
}
