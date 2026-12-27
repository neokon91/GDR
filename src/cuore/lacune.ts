// LACUNE: che cosa manca al mondo per poterci giocare. Poche regole, solo quelle che al tavolo si sentono.
import { CHIUSE, FINITE } from "./avventure";
import { nonCePiu } from "./conseguenze";
import { INDIZI, leggiRighe } from "./meccaniche";
import { inCorso, prossimo, type Orologio } from "./tempo";
import { pieno, testo, type Dati } from "./valori";

/** Una nota coi suoi legami: di ognuno, quale relazione è, da che lato, e di che tipo è l'altra nota. */
export type Guardata = {
  tipo: string;
  fm: Dati;
  orologio: Orologio | null;
  legami: { id: string; inversa: boolean; tipo: string }[];
  /** Quanti indizi cita una frase: un link a una persona non è un indizio. */
  indizi: (testo: string) => number;
  /** Il gioco scelto ha dei valori per questo tipo, e qui non ce n'è nessuno. */
  senzaNumeri?: boolean;
  /** In un'avventura, le scene a cui non porta niente. */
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
    (n) => n.tipo === "personaggio" && genere(n) === "antagonista" && !pieno(n.fm.piano) && !pieno(n.fm.mossa),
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
    // Con le rivelazioni si conta per ognuna; se la soluzione si decide giocando, gli indizi non puntano a niente.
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

/** Un regno venuto dalla mappa e ancora lontano dal gioco non ha niente che manchi: ci si pensa quando ci si arriva. */
const IN_GIOCO = ["personaggio", "creatura", "missione", "avventura", "evento", "segreto", "sessione"];
const lontana = (n: Guardata) => pieno(n.fm.azgaar) && !n.legami.some((l) => IN_GIOCO.includes(l.tipo));

/** Per ogni regola, le note a cui manca qualcosa. Una nota compare una volta sola, sotto la mancanza più urgente. */
export function lacune<T extends Guardata>(note: T[]): { titolo: string; note: T[] }[] {
  const viste = new Set<T>();
  return REGOLE.map(([titolo, manca]) => {
    const sue = note.filter((n) => !viste.has(n) && !lontana(n) && !nonCePiu(n.fm.stato) && manca(n));
    for (const n of sue) viste.add(n);
    return { titolo, note: sue };
  }).filter((x) => x.note.length);
}
