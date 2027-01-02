/** @file Tipi TypeScript del modello dati: note, campi, relazioni e moduli di gioco. */
import type { IdRelazione, IdTipo } from "../entita";
import type { Gradi } from "../gradi";
import type { Regole } from "../regole";
import type { Dati } from "../valori";

export type Campo = {
  chiave: string;
  etichetta: string;
  tipo: "testo" | "numero" | "si_no" | "scelta" | "scelte" | "lista" | "righe" | "coppie" | "voci";
  /** Opzioni: valore scritto nella nota ed etichetta mostrata. */
  opzioni: { valore: string; nome: string }[];
  /** Le opzioni sono suggerimenti: è ammesso un valore diverso. */
  libera: boolean;
  segreto: boolean;
  /** Chiave che contiene il valore insieme ad altri. */
  gruppo: string;
  /** Esempio mostrato quando il campo è vuoto. */
  aiuto: string;
  /** Visibile anche se vuoto: sempre, o solo per i generi indicati. */
  base: boolean | string[];
  /** Generi o campi sì/no che attivano il campo; `-` indica un'esclusione. Un elenco vuoto non pone limiti. */
  per: string[];
  /** Nei moduli: campo del mondo collegato, nella forma `tipo.campo`. */
  da: string;
  /** Estremi della scala, per le opzioni ordinate su cinque livelli. */
  poli: string[];
  /** Asse: nella nota è memorizzato il numero del livello, da 1 a 5. */
  asse: boolean;
  /** Descrizioni dei livelli di un asse specifiche per genere. */
  generi: Record<string, { poli: string[]; gradi: string[] }>;
  /** Segno iniziale delle righe. */
  segno: "spunta" | "passi" | "";
  /** Pannello che gestisce il campo al posto dell'elenco. */
  pannello: string;
};

/** Struttura della scheda in lettura. */
export type Forma = {
  immagine: "ritratto" | "stemma" | "fascia";
  colore: string;
  /** Valori brevi, in riga. */
  riga: string[];
  /** Relazioni in evidenza; con `-` sono inverse. */
  legami: string[];
  /** Relazioni le cui note sono mostrate in Panoramica. */
  vista: string[];
  /** Campo in forma di citazione. */
  citazione: string;
  /** Campi in riquadri. */
  forte: string[];
  /** Riquadri in sequenza. */
  verso: boolean;
};

/** Sezione tematica: campi e relazioni. Con `-` la relazione è inversa. */
export type Parte = { titolo: string; campi: string[]; relazioni: string[] };
/** Linguetta: sezioni ed elementi aggiuntivi (assi, gioco, mappa). */
export type Linguetta = { titolo: string; sezioni: string[]; pezzi: string[] };
export type Genere = { nome: string; descrizione: string };
/** Etichetta associata a una combinazione di assi, con la relativa domanda. */
export type Profilo = {
  nome: string;
  se: { asse: string; verso: "<" | ">"; soglia: number }[];
  chiede: string;
  per: string[];
};

/** Domanda iniziale la cui risposta compila un campo. */
export type Domanda = { campo: string; domanda: string };
/** Nota collegata creabile dalla scheda; `per` limita i generi. */
export type Partenza = {
  nome: string;
  tipo: IdTipo;
  relazione: string;
  inversa: boolean;
  genere: string;
  per: string[];
};

/** Impostazioni della voce: domande iniziali e testo centrale. Non riguarda le voci del catalogo. */
export type PaginaVoce = { domande: Domanda[] };
export type Tipo = {
  id: IdTipo;
  nome: string;
  icona: string;
  cartella: string;
  /** Famiglia di appartenenza in «Crea» e nella Home. */
  famiglia: string;
  /** Generi del tipo. */
  generi: Genere[];
  campi: Campo[];
  /** Etichette ricavate dagli assi. */
  profili: Profilo[];
  /** Proprietà usata dalla cronologia. */
  data: string;
  /** Proprietà di inizio e fine: nascita e morte, fondazione e scioglimento. */
  vita: { inizio: string; fine: string } | null;
  /** Indica se il tipo può avere un orologio. */
  orologio: boolean;
  /** Generi che ammettono un elenco di stanze. */
  stanze: string[];
  scheda: Forma;
  /** Sezioni di campi e relazioni; ogni elemento appartiene a una sola sezione. */
  sezioni: Parte[];
  linguette: Linguetta[];
  /** Presentazione con testo centrale. In sua assenza la scheda è interamente in alto. */
  voce: PaginaVoce | null;
  /** Note collegate creabili dalla scheda. */
  aggiungi: Partenza[];
  /** Pannelli in Panoramica; gli altri sono assegnati alle linguette. */
  pannelli: string[];
  /** Tipo a istanza unica, che contiene il resto del mondo: non è creabile e non ha relazioni. */
  uno: boolean;
  /** Proprietà iniziali; `{{mondo}}` è sostituito dal nome del mondo. */
  nasce: Dati;
};

export type Relazione = {
  id: IdRelazione;
  etichetta: string;
  inversa: string;
  da: string[];
  a: string[];
  svelabile: boolean;
  /** Tipi per i quali la relazione è unica. */
  unico: string[];
  /** Relazioni incompatibili tra le stesse due note. */
  esclude: string[];
  /** Relazione transitiva, priva di cicli. */
  catena: boolean;
  /** Tono del rapporto, che ne determina il colore nella mappa. */
  tono: "ostile" | "amico" | "";
  /** Etichetta specifica per tipo: un evento «si svolge a», non «si trova in». */
  per: Record<string, { etichetta: string; inversa: string }>;
};

/** `gradi`: il risultato è interpretato con i gradi del gioco. */
export type Prova = { nome: string; formula: string; riesce: string; gradi: boolean };
/** Aggancio: relazione che trasferisce valori alla scheda. Nei modelli, `da` è la nota di origine. */
export type Aggancio = {
  /** Relazioni da percorrere in sequenza. */
  via: string[];
  tipo: string;
  /** Campo richiesto nella nota di origine. */
  serve: string;
  /** Motivi della relazione che escludono l'aggancio: «nello zaino». */
  tranne: string[];
  /** Condizione sul contenuto di un campo della nota. */
  se: { campo: string; contiene: string } | null;
  tutto: boolean;
  /** Campo di destinazione e campo di origine; `nome` indica il nome della nota. */
  prendi: Record<string, string>;
  voce: { campo: string; nome: string; testo: string; altrimenti: string } | null;
  /**
   * Valore migliore tra quelli disponibili, con l'aggiunta di quelli che iniziano con `+`; `senza` è il valore di
   * partenza.
   */
  somma: { campo: string; valore: string; senza: string; massimo: number | null } | null;
};

export type Modulo = {
  id: string;
  nome: string;
  dado: string;
  campi: Record<string, Campo[]>;
  tiri: Record<string, Prova[]>;
  gradi: Gradi;
  schede: Record<string, string>;
  /** Tipi di nota che sono anche statblock di Atlas e relativo modello. */
  statblock: Record<string, string>;
  /** `statblock: true`: il modello di Atlas è generato dai campi. */
  statblockRicavato: boolean;
  /** Impostazioni della raccolta di Atlas: sistema, condizioni, griglia. */
  atlas: Dati;
  /** Agganci per tipo di nota. */
  agganci: Record<string, Aggancio[]>;
  /** Campi testuali cumulativi, separati da virgole. */
  uniscono: string[];
  /** Campi compilabili dal catalogo e genere delle voci. */
  raccoglie: Record<string, { campo: string; genere: string }>;
  /** Corrispondenza tra i risultati dei generatori e le voci del catalogo. */
  generatori: Record<string, { colonna: string; voci: Record<string, string> }>;
  regole: Regole;
  /** Schermo del master: colonne del gruppo e regole in evidenza. */
  schermo: { gruppo: Record<string, string>; regole: string[] };
};

export type Modello = { tipi: Tipo[]; relazioni: Relazione[] };
