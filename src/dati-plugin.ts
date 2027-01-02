/** @file Impostazioni salvate dal plugin in `data.json`. */
import type { Rovescia } from "./cuore/conto-alla-rovescia";
import type { FiltroSalvato } from "./servizi/elenchi";

export type DatiPlugin = {
  mondo: string;
  gioco: string;
  /** Solo worldbuilding: nella Home sono omessi gli strumenti di gioco. */
  soloMondo: boolean;
  /** Converte le etichette del profilo in tag. */
  tagProfilo: boolean;
  /** Modalità app. */
  app: boolean;
  /** Tema del plugin; vuoto per mantenere l'aspetto di Obsidian. */
  tema: string;
  homeAllAvvio: boolean;
  pacchetti: string[];
  /** Conti alla rovescia attivi, in tempo reale. */
  rovescia: Rovescia[];
  /** Versione del modello dati delle note; 0 se non registrata. */
  modello: number;
  /** Hash delle basi generate; 0 se mai generate. */
  tabelle: number;
  /** Hash dei modelli di statblock installati in Atlas. Quelli modificati dall'utente non vengono aggiornati. */
  modelli: Record<string, number>;
  /** Raccolte di Atlas già configurate per il gioco selezionato. */
  sistemate: string[];
  /** Cartelle personalizzate per tipo di nota. */
  cartelle: Record<string, string>;
  /** Filtri salvati. */
  filtri: FiltroSalvato[];
  /** Ultima versione obsoleta del catalogo già segnalata. */
  avvisato: string;
  /** Raccolta di Atlas usata per token e mappe; vuota per quella predefinita. */
  raccolta: string;
  /** Carte da stampare: note o voci del catalogo (`voce:…`). */
  mazzo: string[];
  /** Regole e note fissate. */
  master: { fissate: string[] };
  /** Incongruenze tra date ignorate dall'utente. */
  dateBuone: string[];
  /** Stato delle sezioni richiudibili, per titolo: `true` se chiusa. */
  ripiegate: Record<string, boolean>;
  /** Mostra i primi passi fino al completamento o alla chiusura. */
  primiPassi: boolean;
  /** Aspetto del sito dei giocatori. */
  aspettoSito: string;
  /** Usa il carattere decorativo per i titoli. */
  antico: boolean;
  /** Data dell'ultima modifica manuale del meteo e numero di modifiche. */
  meteo: { giorno: number; giro: number };
  /** Data corrente del mondo, nel formato del calendario. */
  oggi: string;
  /** Percorso della campagna attiva; vuoto in assenza di campagne. */
  campagna: string;
};

/** Valori alla prima installazione. */
export const DATI_INIZIALI = (): DatiPlugin => ({
  mondo: "",
  gioco: "",
  homeAllAvvio: true,
  pacchetti: ["profondo"],
  rovescia: [],
  modello: 0,
  tabelle: 0,
  modelli: {},
  cartelle: {},
  filtri: [],
  sistemate: [],
  avvisato: "",
  raccolta: "",
  mazzo: [],
  master: { fissate: [] },
  dateBuone: [],
  ripiegate: {},
  primiPassi: false,
  soloMondo: false,
  tagProfilo: true,
  app: false,
  tema: "",
  aspettoSito: "pergamena",
  antico: true,
  meteo: { giorno: -1, giro: 0 },
  oggi: "",
  campagna: "",
});
