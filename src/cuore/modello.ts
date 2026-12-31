// MODELLO: tipi di nota, relazioni e moduli di gioco. Tutto viene da YAML; qui si legge e si controlla.
import { periodo } from "./vita";
import { stringify } from "yaml";
import { leggiCorpo } from "./blocchi";
import type { IdRelazione, IdTipo } from "./entita";
import { leggiGradi, type Gradi } from "./gradi";
import { idStatblock } from "./statblock";
import { controlla, rendi } from "./modelli";
import { leggiRighe } from "./meccaniche";
import { forse, leggiRegole, type Regole } from "./regole";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Campo = {
  chiave: string;
  etichetta: string;
  tipo: "testo" | "numero" | "si_no" | "scelta" | "scelte" | "lista" | "righe" | "coppie" | "voci";
  /** Le scelte: che cosa si scrive nella nota, e come si legge. */
  opzioni: { valore: string; nome: string }[];
  /** Le opzioni sono un aiuto: se ne può scrivere un'altra. */
  libera: boolean;
  segreto: boolean;
  /** Sta sotto questa chiave, insieme ad altri. */
  gruppo: string;
  /** Un esempio, mostrato finché è vuoto. */
  aiuto: string;
  /** Si vede subito, anche vuoto: sempre, o solo in questi generi. */
  base: boolean | string[];
  /** Solo per questi generi, o se questi sì sono spuntati; con `-` davanti, tranne. Nessuno vuol dire sempre. */
  per: string[];
  /** Nei moduli: segue un campo del mondo, scritto `tipo.campo`. */
  da: string;
  /** I due estremi, se le opzioni sono cinque gradini fra due opposti; altrimenti nessuno. */
  poli: string[];
  /** È un asse: nella nota sta scritto il numero del gradino, da 1 a 5. */
  asse: boolean;
  /** Di un asse: gli stessi cinque valori con le parole di un genere. La gerarchia di un culto non è quella di una banda. */
  generi: Record<string, { poli: string[]; gradi: string[] }>;
  /** Nelle righe: che cosa sta davanti a ognuna. */
  segno: "spunta" | "passi" | "";
  /** Lo mostra e lo scrive un pannello, non l'elenco dei campi. */
  pannello: string;
};
/** Com'è fatta la scheda di un tipo quando si legge: ogni cosa ha la forma di quello che è. */
export type Forma = {
  immagine: "ritratto" | "stemma" | "fascia";
  colore: string;
  /** Valori brevi, in fila. */
  riga: string[];
  /** Relazioni in cima; con `-` davanti, viste dall'altro capo. */
  legami: string[];
  /** Relazioni di cui la Panoramica mostra le note. */
  vista: string[];
  /** Un campo da leggere ad alta voce. */
  citazione: string;
  /** Le carte in vista. */
  forte: string[];
  /** Le carte sono passi: uno porta all'altro. */
  verso: boolean;
};
/** Un tema di una nota: i campi e le relazioni che ne parlano. Con `-` davanti, la relazione è vista dall'altro capo. */
export type Parte = { titolo: string; campi: string[]; relazioni: string[] };
/** Una scheda interna: le sue sezioni, e i pezzi (assi, gioco, mappa) che ci stanno. */
export type Linguetta = { titolo: string; sezioni: string[]; pezzi: string[] };
export type Genere = { nome: string; descrizione: string };
/** Un nome per certi valori di più assi insieme, e la domanda che lasciano aperta. */
export type Profilo = {
  nome: string;
  se: { asse: string; verso: "<" | ">"; soglia: number }[];
  chiede: string;
  per: string[];
};
/** Una domanda che fa scrivere: la risposta è un campo. */
export type Domanda = { campo: string; domanda: string };
/** Una nota che può nascere da questa, già collegata; `per`, solo da questi generi. */
export type Partenza = {
  nome: string;
  tipo: IdTipo;
  relazione: string;
  inversa: boolean;
  genere: string;
  per: string[];
};
/** Il campo che presenta una nota in una frase; niente, se quel tipo non ne ha uno. */
export const campoFrase = (t: Tipo): string =>
  t.voce?.domande[0]?.campo ?? (t.campi.some((c) => c.chiave === "in_breve") ? "in_breve" : "");
/** Una nota che si scrive a domande, col testo al centro. Le voci del catalogo sono un'altra cosa. */
export type PaginaVoce = { domande: Domanda[] };
export type Tipo = {
  id: IdTipo;
  nome: string;
  icona: string;
  cartella: string;
  /** Con quali altri tipi si trova, in «Crea» e nella Home. */
  famiglia: string;
  /** Che cosa può essere una nota di questo tipo. */
  generi: Genere[];
  campi: Campo[];
  /** I nomi che si danno a certe combinazioni dei suoi assi. */
  profili: Profilo[];
  /** La proprietà che dice quando: mette la nota nella cronologia. */
  data: string;
  /** Le proprietà con l'inizio e la fine: nascita e morte, fondazione e scioglimento. */
  vita: { inizio: string; fine: string } | null;
  /** Se può avere un orologio che avanza. */
  orologio: boolean;
  /** I generi che possono elencare le loro stanze. */
  stanze: string[];
  scheda: Forma;
  /** I temi in cui si dividono i suoi campi e i suoi legami; ognuno sta in uno solo. */
  sezioni: Parte[];
  linguette: Linguetta[];
  /** La pagina col testo al centro. Senza, la scheda sta tutta sopra. */
  voce: PaginaVoce | null;
  /** Che cosa può nascere da qui, già collegato. */
  aggiungi: Partenza[];
  /** I pannelli in Panoramica; gli altri li nominano le linguette. */
  pannelli: string[];
  /** Ce n'è uno solo, e tutto il resto ci sta dentro: non si crea fra gli altri e non ha legami. */
  uno: boolean;
  /** Proprietà con cui nasce; `{{mondo}}` è il nome del mondo. */
  nasce: Dati;
};
export type Relazione = {
  id: IdRelazione;
  etichetta: string;
  inversa: string;
  da: string[];
  a: string[];
  svelabile: boolean;
  /** Una nota di questi tipi ne ha una sola. */
  unico: string[];
  /** Relazioni che non possono stare fra le stesse due note insieme a questa. */
  esclude: string[];
  /** Si percorre da una nota all'altra, e non può girare in tondo. */
  catena: boolean;
  /** Se unisce o divide: dà il colore alla mappa delle relazioni. */
  tono: "ostile" | "amico" | "";
  /** Come si chiama quando la scrive una nota di questo tipo: un evento «si svolge a», non «si trova in». */
  per: Record<string, { etichetta: string; inversa: string }>;
};
/** `gradi`: il risultato si legge coi gradi del gioco. */
export type Prova = { nome: string; formula: string; riesce: string; gradi: boolean };
/** Una relazione che porta valori nella scheda. In un modello, `da` è la nota a cui porta. */
export type Aggancio = {
  /** Le relazioni da seguire, una dopo l'altra. */
  via: string[];
  tipo: string;
  /** Il campo che la fonte deve avere. */
  serve: string;
  /** Se il motivo del legame dice una di queste cose, non conta: «nello zaino». */
  tranne: string[];
  /** Solo se un campo della nota contiene questo. */
  se: { campo: string; contiene: string } | null;
  tutto: boolean;
  /** Campo della scheda, e da quale campo della fonte; `nome` è il suo nome. */
  prendi: Record<string, string>;
  voce: { campo: string; nome: string; testo: string; altrimenti: string } | null;
  /** Il migliore fra i valori, più quelli che cominciano con `+`; `senza` è da dove si parte se non ce n'è uno. */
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
  /** I tipi le cui note sono anche statblock di Atlas, e con quale modello. */
  statblock: Record<string, string>;
  /** `statblock: true`: il modello di Atlas non è disegnato a mano, si ricava dai campi. */
  statblockRicavato: boolean;
  /** Le impostazioni della raccolta di Atlas per questo gioco: sistema, condizioni, griglia. */
  atlas: Dati;
  /** Che cosa la scheda di ogni tipo prende dal mondo, seguendo le relazioni. */
  agganci: Record<string, Aggancio[]>;
  /** I campi di testo che raccolgono da più parti, separati da virgole. */
  uniscono: string[];
  /** I campi che si riempiono scegliendo dal catalogo, e da quale genere. */
  raccoglie: Record<string, { campo: string; genere: string }>;
  /** Per ogni generatore: a quale voce del catalogo somiglia quello che è uscito in una colonna. */
  generatori: Record<string, { colonna: string; voci: Record<string, string> }>;
  regole: Regole;
  /** Lo schermo del master: le colonne del gruppo, e le regole che si cercano più spesso, coi nomi del catalogo. */
  schermo: { gruppo: Record<string, string>; regole: string[] };
};
export type Modello = { tipi: Tipo[]; relazioni: Relazione[] };

export const ID = /^[a-z][a-z0-9_]*$/;
const TIPI_CAMPO = new Set(["testo", "numero", "si_no", "scelta", "scelte", "lista", "righe", "coppie", "voci"]);
const DI_UN_CAMPO = new Set([
  "etichetta",
  "tipo",
  "opzioni",
  "libera",
  "segreto",
  "in",
  "aiuto",
  "base",
  "per",
  "da",
  "poli",
  "segno",
  "pannello",
]);
/** Le chiavi del frontmatter che il nucleo usa per sé: un campo non può chiamarsi così. */
export const RISERVATE = new Set([
  "tipo",
  "gioco",
  "agganci",
  "immagine",
  "tags",
  "aliases",
  "cssclasses",
  "numero",
  "svelata",
  "mappa_svelata",
  "esagoni",
  "tracce",
  "aggiunte",
  "citta",
  "stemma",
  "azgaar",
  "mappa",
  "fonte",
  "statblock",
  "atlas-template",
  "name",
  "image",
  "passi",
  "passi_totali",
  "presagi",
  "ogni",
  "mosso_il",
  "pe_dati",
  "spartito",
  "svelate",
  "mappe_svelate",
  "scoperti",
  "stato_dal",
  "fermato",
  "atlas-type",
  "atlas-id",
  "campaign",
]);

/** Un campo da solo, fuori da ogni tipo. */
export const campoLibero = (chiave: string, etichetta: string, aiuto = ""): Campo => ({
  chiave,
  etichetta,
  aiuto,
  tipo: "testo",
  opzioni: [],
  libera: false,
  segreto: false,
  gruppo: "",
  base: false,
  per: [],
  da: "",
  poli: [],
  asse: false,
  generi: {},
  segno: "",
  pannello: "",
});
/** Un campo che non sta nell'elenco dei campi: un asse, o quello che mostra un pannello. */
export const aParte = (c: Campo): boolean => c.asse || !!c.pannello;

/** I campi di un tipo. Quelli del vocabolario si citano per nome: il tipo può ritoccarli, ma non cambiarne la forma. */
function campi(v: unknown, dove: string, guai: string[], vocabolario: Dati = {}): Campo[] {
  const out: Campo[] = [];
  for (const [chiave, x] of Object.entries(oggetto(v))) {
    const comune = oggetto(vocabolario[chiave]),
      suo = oggetto(x),
      c = { ...comune, ...suo },
      tipo = testo(c.tipo) || "testo";
    if (chiave in vocabolario && tipo !== (testo(comune.tipo) || "testo")) {
      guai.push(
        `${dove}.${chiave}: nel vocabolario è «${testo(comune.tipo) || "testo"}»; per un'altra forma usa un altro nome`,
      );
      continue;
    }
    // Quasi sempre è una virgola in un'etichetta senza virgolette.
    for (const k of Object.keys(c))
      if (!DI_UN_CAMPO.has(k))
        guai.push(`${dove}.${chiave}: «${k}» non è valido in questa posizione. Verificare le virgolette`);
    if (!ID.test(chiave) || RISERVATE.has(chiave)) {
      guai.push(`${dove}: il campo «${chiave}» ha un nome non valido o riservato`);
      continue;
    }
    if (!TIPI_CAMPO.has(tipo)) {
      guai.push(
        `${dove}.${chiave}: tipo «${tipo}» sconosciuto (testo, numero, si_no, scelta, scelte, lista, righe, coppie, voci)`,
      );
      continue;
    }
    const opzioni = Array.isArray(c.opzioni)
      ? c.opzioni
          .map(testo)
          .filter(Boolean)
          .map((x) => ({ valore: x, nome: x }))
      : Object.entries(oggetto(c.opzioni)).map(([valore, nome]) => ({ valore, nome: testo(nome) || valore }));
    if ((tipo === "scelta" || tipo === "scelte") && !opzioni.length) {
      guai.push(`${dove}.${chiave}: una scelta vuole le sue opzioni`);
      continue;
    }
    const poli = lista(c.poli).map(testo);
    if (poli.length && (poli.length !== 2 || opzioni.length !== GRADINI))
      guai.push(`${dove}.${chiave}: fra due poli ci vogliono ${GRADINI} gradini`);
    out.push({
      chiave,
      etichetta: testo(c.etichetta) || chiave,
      tipo: tipo as Campo["tipo"],
      opzioni,
      libera: c.libera === true,
      segreto: c.segreto === true,
      gruppo: testo(c.in),
      aiuto: testo(c.aiuto),
      base: Array.isArray(c.base) ? c.base.map(testo) : c.base === true,
      per: lista(c.per).map(testo).filter(Boolean),
      da: testo(c.da),
      poli: poli.length === 2 && opzioni.length === GRADINI ? poli : [],
      asse: false,
      generi: {},
      segno: c.segno === "passi" || c.segno === "spunta" ? c.segno : "",
      pannello: testo(c.pannello),
    });
  }
  return out;
}

const GRADINI = 5;
/** Gli assi di un tipo: dal vocabolario, coi ritocchi del tipo. Sono scelte fra 1 e 5, riservate al master. */
function assi(v: unknown, dove: string, guai: string[], vocabolario: Dati): Campo[] {
  const grezzi = Object.entries(oggetto(v)).flatMap(([chiave, x]) => {
    const a = { ...oggetto(vocabolario[chiave]), ...oggetto(x) };
    const poli = lista(a.poli).map(testo),
      gradi = lista(a.gradi).map(testo);
    if (poli.length !== 2 || gradi.length !== GRADINI) {
      guai.push(`${dove}, asse «${chiave}»: servono 2 poli e ${GRADINI} gradi`);
      return [];
    }
    const campo = {
      etichetta: testo(a.etichetta) || poli.join(" – "),
      tipo: "scelta",
      opzioni: Object.fromEntries(gradi.map((g, i) => [i + 1, g])),
      poli,
      segreto: a.segreto !== false,
      per: a.per,
    };
    return [[chiave, campo] as const];
  });
  return campi(Object.fromEntries(grezzi), dove, guai).map((c) => {
    const generi: Campo["generi"] = {};
    for (const [g, x] of Object.entries(oggetto(oggetto(oggetto(v)[c.chiave]).generi))) {
      // Di solito cambiano solo i gradi; per qualcuno anche gli estremi.
      const gradi = (Array.isArray(x) ? x : lista(oggetto(x).gradi)).map(testo),
        poli = Array.isArray(x) ? [] : lista(oggetto(x).poli).map(testo);
      if (gradi.length === GRADINI && (!poli.length || poli.length === 2))
        generi[g] = { gradi, poli: poli.length ? poli : c.poli };
      else guai.push(`${dove}, asse «${c.chiave}»: per «${g}» servono ${GRADINI} gradi`);
    }
    return { ...c, asse: true, generi };
  });
}
/** Un asse con le parole di questo genere, se ne ha di sue. */
export const perGenere = (c: Campo, genere: string): Campo => {
  const sue = c.generi[genere];
  return sue ? { ...c, poli: sue.poli, opzioni: c.opzioni.map((o, i) => ({ ...o, nome: sue.gradi[i]! })) } : c;
};
const CONDIZIONE = /^([a-z_]+)\s*([<>])\s*([1-5])$/;
/** Le etichette di un tipo. Una che nasce da un asse solo, o da uno che il tipo non ha, non vale. */
function profili(v: unknown, dove: string, suoi: Campo[], guai: string[]): Profilo[] {
  return Object.entries(oggetto(v)).flatMap(([nome, x]) => {
    const r = oggetto(x);
    // Chi estende il modello può toglierne una lasciandola vuota.
    if (!Object.keys(r).length) return [];
    const se = lista(r.se).flatMap((t) => {
      const m = CONDIZIONE.exec(testo(t));
      return m && suoi.some((c) => c.asse && c.chiave === m[1])
        ? [{ asse: m[1]!, verso: m[2] as "<" | ">", soglia: Number(m[3]) }]
        : [];
    });
    if (se.length < 2 || se.length !== lista(r.se).length) {
      guai.push(`${dove}, profilo «${nome}»: servono almeno due condizioni sui suoi assi, per esempio «durezza>3»`);
      return [];
    }
    return [{ nome, se, chiede: testo(r.chiede), per: lista(r.per).map(testo) }];
  });
}

/** Fonde due oggetti YAML: le mappe per chiave, i capi di una relazione si sommano, il resto lo decide il secondo. */
function fondi(a: Dati, b: Dati): Dati {
  const out: Dati = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const x = out[k];
    out[k] =
      ["da", "a", "unico", "esclude"].includes(k) && Array.isArray(x)
        ? [...new Set([...lista(x), ...lista(v)])]
        : v && x && typeof v === "object" && typeof x === "object" && !Array.isArray(v) && !Array.isArray(x)
          ? fondi(x as Dati, v as Dati)
          : v;
  }
  return out;
}

const campoGenere = (generi: Genere[], domanda: string): Campo => ({
  ...campoLibero("genere", domanda || "Tipo"),
  tipo: "scelta",
  base: true,
  opzioni: generi.map((g) => ({ valore: g.nome, nome: g.nome })),
});
/**
 * Se i giocatori possono leggere un campo. Oltre a quelli riservati resta fuori il ruolo di un personaggio nella storia:
 * «antagonista» direbbe da che parte sta prima che lo scoprano.
 */
export const pubblico = (tipo: string, c: Campo): boolean =>
  !c.segreto && !(tipo === "personaggio" && c.chiave === "genere");
/** Un elenco di generi ammessi; con `-` davanti, di quelli esclusi. Vuoto, vanno bene tutti. */
export const ammette = (per: string[], che: string[]): boolean => {
  const no = per.filter((x) => x.startsWith("-")),
    si = per.filter((x) => !x.startsWith("-"));
  return !no.some((x) => che.includes(x.slice(1))) && (!si.length || si.some((x) => che.includes(x)));
};
/** Se un campo ha senso per una nota di questo genere. Finché il genere non c'è, solo quelli di tutti. */
export const riguarda = (c: Campo, che: string[]): boolean => ammette(c.per, che);
/** Che cos'è una nota: il suo genere, e i sì che ha spuntato (`unica`). Da questo dipende quali campi ha. */
export const cheCose = (campi: Campo[], fm: Dati): string[] =>
  [testo(fm.genere), ...campi.flatMap((c) => (c.tipo === "si_no" && fm[c.chiave] === true ? [c.chiave] : []))].filter(
    Boolean,
  );

/** Se un campo si vede anche vuoto. Finché il genere non c'è, solo quelli di base per tutti: il resto dipende da lui. */
export const diBase = (c: Campo, che: string[]): boolean =>
  riguarda(c, che) && (Array.isArray(c.base) ? c.base.some((x) => che.includes(x)) : c.base);
const POCHI = 3;
/**
 * Fra i campi vuoti di una sezione, quelli da tenere in vista: di base, o già usati in un'altra nota di questo tipo. Gli
 * altri si cercano. Se da cercare sarebbero pochi, si vedono tutti; se di consueti non ce n'è, si vedono i primi.
 */
export function inVista(campi: Campo[], che: string[], usati: ReadonlySet<string>): Campo[] {
  const consueti = campi.filter((c) => diBase(c, che) || usati.has(c.chiave));
  if (campi.length - consueti.length < POCHI) return campi;
  return consueti.length ? consueti : campi.slice(0, 2);
}

const COLORI = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];
const IMMAGINI = ["ritratto", "stemma", "fascia"] as const;
/** La forma della scheda; un nome che il tipo non ha si dice, e si salta. */
function forma(v: unknown, id: string, suoi: Dati, guai: string[]): Forma {
  const f = oggetto(v);
  const noti = (chiave: string, x: unknown) =>
    lista(x)
      .map(testo)
      .filter((k) => k in suoi || (guai.push(`${id}, scheda, ${chiave}: il campo «${k}» non c'è`), false));
  return {
    immagine: IMMAGINI.find((x) => x === f.immagine) ?? "fascia",
    colore: COLORI.find((x) => x === f.colore) ?? "",
    riga: noti("riga", f.riga),
    legami: lista(f.legami).map(testo),
    vista: lista(f.vista).map(testo),
    citazione: noti("citazione", f.citazione)[0] ?? "",
    forte: noti("forte", f.forte),
    verso: f.verso === true,
  };
}

/** `vita: [nascita, morte]`: due campi del tipo. */
function arco(x: unknown, id: string, suoi: Campo[], guai: string[]): Tipo["vita"] {
  const [inizio = "", fine = ""] = lista(x).map(testo);
  if (!inizio) return null;
  for (const k of [inizio, fine])
    if (k && !suoi.some((c) => c.chiave === k)) guai.push(`${id}: in «vita» il campo «${k}» non esiste`);
  return { inizio, fine };
}

const PANNELLI = [
  "campagna",
  "avventura",
  "schema",
  "diramazioni",
  "incontro",
  "influenza",
  "posizione",
  "obiettivi",
  "avanzamento",
  "teoria",
  "scorta",
  "effetti",
  "rifugio",
  "bottega",
  "tesoro",
  "cassa",
  "aggiunte",
  "reputazione",
  "trattativa",
  "carattere",
  "conseguenze",
  "percorso",
  "famiglia",
  "cariche",
];
function voce(v: Dati, id: string, campi: Campo[], guai: string[]): PaginaVoce {
  return {
    domande: Object.entries(oggetto(v.domande)).flatMap(([campo, x]) => {
      if (campi.some((c) => c.chiave === campo)) return [{ campo, domanda: testo(x) }];
      guai.push(`${id}, voce: il campo «${campo}» non c'è`);
      return [];
    }),
  };
}
/** Le note che nascono da questa, coi loro bottoni. Le ha anche chi non è una voce: una missione. */
const partenze = (v: unknown): Partenza[] =>
  Object.entries(oggetto(v)).map(([nome, x]) => {
    const a = oggetto(x),
      r = testo(a.relazione);
    return {
      nome,
      tipo: testo(a.tipo) as IdTipo,
      relazione: r.replace(/^-/, ""),
      inversa: r.startsWith("-"),
      genere: testo(a.genere),
      per: lista(a.per).map(testo),
    };
  });
const PEZZI = ["assi", "gioco", "mappa", ...PANNELLI];
function linguette(t: Dati, id: string, guai: string[]): Linguetta[] {
  const sezioni = Object.keys(oggetto(t.sezioni));
  return Object.entries(oggetto(t.linguette)).map(([titolo, x]) => {
    const voci = lista(x).map(testo);
    for (const v of voci)
      if (!PEZZI.includes(v) && !sezioni.includes(v)) guai.push(`${id}, linguetta «${titolo}»: «${v}» non c'è`);
    return { titolo, sezioni: voci.filter((v) => sezioni.includes(v)), pezzi: voci.filter((v) => PEZZI.includes(v)) };
  });
}

/** Il modello del nucleo, coi pacchetti accesi e il file dell'utente sopra. I guai si raccolgono: una riga sbagliata non spegne il resto. */
export function leggiModello(base: string, utente: string | null, guai: string[], pacchetti: string[] = []): Modello {
  let extra: Dati = {};
  if (utente) {
    try {
      extra = leggiCorpo(utente);
    } catch (e) {
      guai.push(`_gdr/tipi.yaml: ${(e as Error).message}`);
    }
  }
  const grezzo = fondi(
    pacchetti.reduce((m, p) => fondi(m, leggiCorpo(p)), leggiCorpo(base)),
    extra,
  );
  const vocabolario = oggetto(grezzo.campi);
  const tipi: Tipo[] = [];
  for (const [id, x] of Object.entries(oggetto(grezzo.tipi))) {
    const t = oggetto(x);
    if (!ID.test(id)) {
      guai.push(`Tipo «${id}»: usa minuscole, numeri e _`);
      continue;
    }
    const nome = testo(t.nome) || id;
    // La cartella resta dentro il vault, senza caratteri che un sistema rifiuta.
    const cartella = (testo(t.cartella) || nome).split("/").map(nomeFile).filter(Boolean).join("/");
    const generi = Object.entries(oggetto(t.generi)).map(([g, d]) => ({ nome: g, descrizione: testo(d) }));
    const suoi = [...campi(t.campi, id, guai, vocabolario), ...assi(t.assi, id, guai, oggetto(grezzo.assi))];
    for (const c of suoi)
      for (const g of [...c.per.map((x) => x.replace(/^-/, "")), ...(Array.isArray(c.base) ? c.base : [])])
        if (!generi.some((x) => x.nome === g) && !suoi.some((x) => x.chiave === g && x.tipo === "si_no"))
          guai.push(`${id}.${c.chiave}: il genere «${g}» non esiste`);
    if (generi.length) suoi.unshift(campoGenere(generi, testo(t.genere)));
    tipi.push({
      // Anche i tipi del vault: il codice non li nomina, e per lui sono come gli altri.
      id: id as IdTipo,
      nome,
      icona: testo(t.icona) || "file",
      cartella,
      famiglia: testo(t.famiglia) || "Altro",
      generi,
      campi: suoi,
      profili: profili(oggetto(grezzo.profili)[id], id, suoi, guai),
      data: testo(t.data),
      vita: arco(t.vita, id, suoi, guai),
      orologio: t.orologio === true,
      stanze: lista(t.stanze).map(testo),
      scheda: forma(t.scheda, id, oggetto(t.campi), guai),
      // Le relazioni si riconoscono dopo, quando ci sono tutte.
      sezioni: Object.entries(oggetto(t.sezioni)).map(([titolo, x]) => ({
        titolo,
        campi: lista(x).map(testo),
        relazioni: [],
      })),
      linguette: linguette(t, id, guai),
      voce: t.voce ? voce(oggetto(t.voce), id, suoi, guai) : null,
      aggiungi: partenze(oggetto(t.voce).aggiungi ?? t.aggiungi),
      pannelli: lista(t.pannelli)
        .map(testo)
        .filter((x) => PANNELLI.includes(x) || (guai.push(`${id}: il pannello «${x}» non c'è`), false)),
      uno: t.uno === true,
      nasce: oggetto(t.nasce),
    });
  }
  const noti = new Set<string>(tipi.map((t) => t.id));
  const relazioni: Relazione[] = [];
  for (const [id, x] of Object.entries(oggetto(grezzo.relazioni))) {
    const r = oggetto(x),
      capi = (v: unknown) =>
        lista(v)
          .map(testo)
          .filter((t) => noti.has(t) || (guai.push(`Relazione «${id}»: il tipo «${t}» non esiste`), false));
    if (!ID.test(id) || RISERVATE.has(id)) {
      guai.push(`Relazione «${id}»: nome non valido o riservato`);
      continue;
    }
    const etichetta = testo(r.etichetta) || id;
    relazioni.push({
      id: id as IdRelazione,
      etichetta,
      inversa: testo(r.inversa) || etichetta,
      da: capi(r.da),
      a: capi(r.a),
      svelabile: r.svelabile === true,
      unico: lista(r.unico).map(testo),
      esclude: lista(r.esclude).map(testo),
      catena: r.catena === true,
      tono: r.tono === "ostile" || r.tono === "amico" ? r.tono : "",
      per: Object.fromEntries(
        Object.entries(oggetto(r.per)).map(([t, x]) => {
          const suo = oggetto(x);
          return [
            t,
            {
              etichetta: testo(suo.etichetta) || etichetta,
              inversa: testo(suo.inversa) || testo(r.inversa) || etichetta,
            },
          ];
        }),
      ),
    });
  }
  for (const t of tipi) {
    const suaRelazione = (k: string) => {
      const r = relazioni.find((x) => x.id === k.replace(/^-/, ""));
      return !!r && (k.startsWith("-") ? r.a : r.da).includes(t.id);
    };
    t.scheda.legami = t.scheda.legami.filter(
      (k) => suaRelazione(k) || (guai.push(`${t.id}, scheda, legami: «${k}» non è una sua relazione`), false),
    );
    t.scheda.vista = t.scheda.vista.filter(suaRelazione);
    for (const a of t.aggiungi) {
      // Nel mondo c'è già tutto: quello che nasce da lì non ha bisogno di un legame.
      if (t.uno && !a.relazione) continue;
      // Un tipo di un pacchetto spento si salta quando si mostra: qui si controlla solo che la relazione esista per i due.
      const r = relazioni.find((x) => x.id === a.relazione),
        [da, verso] = a.inversa ? [a.tipo, t.id] : [t.id, a.tipo];
      if (noti.has(a.tipo) && !(r?.da.includes(da) && r.a.includes(verso)))
        guai.push(`${t.id}, aggiungi, «${a.nome}»: «${a.relazione}» non va da ${da} a ${verso}`);
    }
    // Una sezione nomina anche le relazioni dei pacchetti spenti: quello che adesso non c'è si salta.
    for (const a of t.sezioni) {
      const voci = a.campi;
      a.campi = voci.filter((k) => t.campi.some((c) => c.chiave === k));
      a.relazioni = voci.filter((k) => !a.campi.includes(k) && suaRelazione(k));
    }
  }
  return { tipi, relazioni };
}

/** Un modulo di gioco; null (con la ragione nei guai) se non si può usare. */
function aggancio(a: Dati, tipo: string, suoi: Campo[], tutti: string[], file: string, guai: string[]): Aggancio {
  const v = oggetto(a.voce),
    s = oggetto(a.somma),
    [campoSe, contiene] = Object.entries(oggetto(a.se))[0] ?? [];
  const prendi = Object.fromEntries(Object.entries(oggetto(a.prendi)).map(([k, x]) => [k, testo(x)]));
  for (const k of [...Object.keys(prendi), testo(v.in), testo(s.in), campoSe ?? ""])
    if (k && !suoi.some((c) => c.chiave === k)) guai.push(`${file}, agganci di ${tipo}: il campo «${k}» non c'è`);
  const noti = [...suoi.map((c) => c.chiave), "da.nome", ...tutti.map((k) => `da.${k}`)];
  for (const m of [v.nome, v.testo, v.altrimenti, s.valore, s.senza].map(testo))
    guai.push(...controlla(m, noti).map((x) => `${file}, agganci di ${tipo}: ${x}`));
  return {
    via: lista(a.via).map(testo),
    tipo: testo(a.tipo),
    serve: testo(a.serve),
    tranne: lista(a.tranne).map(testo),
    se: campoSe ? { campo: campoSe, contiene: testo(contiene) } : null,
    tutto: a.tutto === true,
    prendi,
    voce: v.in
      ? { campo: testo(v.in), nome: testo(v.nome), testo: testo(v.testo), altrimenti: testo(v.altrimenti) }
      : null,
    somma: s.in
      ? { campo: testo(s.in), valore: testo(s.valore), senza: testo(s.senza), massimo: numero(s.massimo) ?? null }
      : null,
  };
}

const DI_UN_MODULO = [
  "id",
  "nome",
  "dado",
  "campi",
  "tiri",
  "gradi",
  "schede",
  "statblock",
  "atlas",
  "agganci",
  "uniscono",
  "raccoglie",
  "generatori",
  "regole",
  "schermo",
];
/** L'id del modulo che questo file modifica, se dice `modifica: dnd55`; altrimenti è un modulo intero. */
export function chiModifica(yaml: string): string {
  try {
    return testo(leggiCorpo(yaml).modifica);
  } catch {
    return "";
  }
}
/** Con `sopra`, le modifiche di chi gioca con regole sue: cambia quello che nominano, il resto resta quello di serie. */
export function leggiModulo(yaml: string, file: string, guai: string[], sopra = ""): Modulo | null {
  let g: Dati;
  try {
    g = leggiCorpo(yaml);
    if (sopra) {
      const { modifica: _, ...suo } = leggiCorpo(sopra);
      // Una voce ancora vuota, coi suggerimenti commentati, non cancella quelle di serie.
      g = fondi(g, Object.fromEntries(Object.entries(suo).filter(([, v]) => v !== null)));
    }
  } catch (e) {
    guai.push(`${file}: ${(e as Error).message}`);
    return null;
  }
  for (const k of Object.keys(g))
    if (!DI_UN_MODULO.includes(k)) {
      const suo = forse(k, DI_UN_MODULO);
      guai.push(`${file}: «${k}» non è riconosciuto${suo && `. Forse «${suo}»?`}`);
    }
  const id = testo(g.id);
  if (!ID.test(id)) {
    guai.push(`${file}: manca un id valido, con lettere minuscole, numeri e _`);
    return null;
  }
  const perTipo = <T>(v: unknown, f: (x: unknown, tipo: string) => T): Record<string, T> =>
    Object.fromEntries(Object.entries(oggetto(v)).map(([t, x]) => [t, f(x, t)]));
  const campiPerTipo = perTipo(g.campi, (x, t) => campi(x, `${file} ${t}`, guai));
  /** Un modello che non va si toglie e si spiega: il resto del modulo continua a funzionare. */
  const buono = (modello: string, tipo: string, dove: string) => {
    const male = controlla(
      modello,
      (campiPerTipo[tipo] ?? []).map((c) => c.chiave),
    );
    guai.push(...male.map((m) => `${file}, ${dove}: ${m}`));
    return !male.length;
  };
  const tuttiICampi = [...new Set(Object.values(campiPerTipo).flatMap((cc) => cc.map((c) => c.chiave)))];
  const agganci = perTipo(g.agganci, (x, t) =>
    lista(x)
      .map(oggetto)
      .map((a) => aggancio(a, t, campiPerTipo[t] ?? [], tuttiICampi, file, guai)),
  );
  const daSe = g.statblock === true;
  return {
    id,
    nome: testo(g.nome) || id,
    agganci,
    uniscono: lista(g.uniscono).map(testo),
    raccoglie: perTipo(g.raccoglie, (x) => ({ campo: testo(oggetto(x).campo), genere: testo(oggetto(x).genere) })),
    generatori: perTipo(g.generatori, (x) => ({
      colonna: testo(oggetto(x).colonna),
      voci: Object.fromEntries(Object.entries(oggetto(oggetto(x).voci)).map(([k, v]) => [k, testo(v)])),
    })),
    dado: testo(g.dado) || "1d20",
    campi: campiPerTipo,
    tiri: perTipo(g.tiri, (x, t) =>
      lista(x)
        .map(oggetto)
        .map((p) => ({
          nome: testo(p.nome),
          formula: testo(p.formula),
          riesce: testo(p.riesce),
          gradi: p.gradi === true,
        }))
        .filter(
          (p) =>
            p.nome && p.formula && buono(p.formula, t, `tiro «${p.nome}»`) && buono(p.riesce, t, `tiro «${p.nome}»`),
        ),
    ),
    gradi: leggiGradi(g.gradi, file, guai),
    schede: perTipo(g.schede, (x, t) => (buono(testo(x), t, `scheda ${t}`) ? testo(x) : "")),
    statblock: daSe
      ? Object.fromEntries(
          ["personaggio", "creatura"].filter((t) => t in oggetto(g.campi)).map((t) => [t, idStatblock(id)]),
        )
      : perTipo(g.statblock, testo),
    statblockRicavato: daSe,
    atlas: oggetto(g.atlas),
    regole: leggiRegole(g.regole, file, guai),
    schermo: {
      gruppo: Object.fromEntries(
        Object.entries(oggetto(oggetto(g.schermo).gruppo))
          .map(([k, v]): [string, string] => [k, testo(v)])
          .filter(([k, v]) => v && buono(v, "personaggio", `schermo «${k}»`)),
      ),
      regole: lista(oggetto(g.schermo).regole).map(testo).filter(Boolean),
    },
  };
}

/** Come si legge una relazione scritta da una nota di questo tipo, dal suo capo o dall'altro. */
export function nomeDa(r: Relazione, tipo: string, inversa: boolean): string {
  const suo = r.per[tipo] ?? r;
  return inversa ? suo.inversa : suo.etichetta;
}
/** Se il motivo di un legame dice che è finito: «ex capitano», «guardia, fino al 1015», «re, dal 790 all'805». */
export function finito(motivo: string, passata: (data: string) => boolean): boolean {
  if (/^ex\b/i.test(motivo)) return true;
  // «dal 790 all'805»: senza «fino», conta solo se finisce con un numero.
  const { al } = periodo(motivo);
  if (al) return passata(al);
  const fine = /\bfino a(?:l|ll'|llo|lla|i)?\s*(.+)$/i.exec(motivo)?.[1];
  return !!fine && passata(fine);
}

/** Una relazione da uno dei due capi, col nome che ha da lì. */
export type Verso = { relazione: Relazione; inversa: boolean; nome: string };
/** Come le sezioni nominano una relazione: col `-` se la scrive l'altra nota. Una reciproca è la stessa dai due lati. */
export const chiaveLegame = (r: Relazione, inversa: boolean): string =>
  (inversa && r.etichetta !== r.inversa ? "-" : "") + r.id;
/** Il posto di una relazione fra le sezioni di un tipo: prima quelle in cima alla scheda, poi una sezione dopo l'altra. */
export function postoLegame(t: Tipo, chiave: string): number {
  const ordine = [...t.scheda.legami, ...t.sezioni.flatMap((a) => a.relazioni)];
  const i = ordine.indexOf(chiave);
  return i < 0 ? ordine.length : i;
}
/** I campi divisi per sezione, nell'ordine del tipo; quelli che nessuna nomina vanno in fondo, sotto `altro`. */
export function perSezione(t: Tipo, tutti: Campo[], altro = "Altri dettagli"): { titolo: string; campi: Campo[] }[] {
  const campi = tutti.filter((c) => !aParte(c));
  const nominati = new Set(t.sezioni.flatMap((a) => a.campi));
  return [
    ...t.sezioni.map((a) => ({
      titolo: a.titolo,
      campi: a.campi.flatMap((k) => campi.find((c) => c.chiave === k) ?? []),
    })),
    { titolo: altro, campi: campi.filter((c) => !nominati.has(c.chiave)) },
  ].filter((x) => x.campi.length);
}

/** Le relazioni che si possono scrivere fra due tipi, da ciascuno dei due capi. */
export function relazioniFra(m: Modello, da: string, a: string): Verso[] {
  const out: Verso[] = [];
  for (const relazione of m.relazioni) {
    const dritta = relazione.da.includes(da) && relazione.a.includes(a);
    if (dritta) out.push({ relazione, inversa: false, nome: nomeDa(relazione, da, false) });
    // Una relazione simmetrica (stessa etichetta nei due versi) si propone una volta sola.
    if (relazione.da.includes(a) && relazione.a.includes(da) && !(dritta && relazione.etichetta === relazione.inversa))
      out.push({ relazione, inversa: true, nome: nomeDa(relazione, a, true) });
  }
  // Prima le più naturali per chi la scrive: una missione è affidata da qualcuno, prima di essere finanziata.
  const t = m.tipi.find((x) => x.id === da);
  const posto = (v: Verso) => (t ? postoLegame(t, chiaveLegame(v.relazione, v.inversa)) : 0);
  return out.sort((x, y) => posto(x) - posto(y));
}

/** Un nome che va bene come file su ogni sistema, e che un [[link]] sa raggiungere. */
export function nomeFile(nome: string): string {
  const pulito = [...nome.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ")]
    .slice(0, 120)
    .join("")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  // Windows non accetta file con questi nomi, qualunque sia l'estensione.
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(pulito) ? `${pulito}_` : pulito;
}
/** «la gente dei pozzi» è una descrizione mentre la si scrive, ma il titolo di una nota comincia maiuscolo. */
export const titolo = (nome: string) => nomeFile(nome).replace(/^\p{Ll}/u, (x) => x.toUpperCase());

/** Il percorso di un link del frontmatter: `[[Aster|la città]]` -> `Aster`. */
export function destinazione(link: unknown): string {
  const t = testo(link),
    m = /^\[\[([^\]|#]+)/.exec(t);
  return (m?.[1] ?? t).trim();
}

/** Il motivo di un legame, scritto come testo del suo link: `[[Voss|gli ha ucciso il fratello]]`. */
export const motivo = (link: unknown): string => /^\[\[[^\]|]+\|([^\]]*)\]\]$/.exec(testo(link))?.[1]?.trim() ?? "";
/** Lo stesso link con un altro motivo; vuoto, lo toglie. */
export function conMotivo(link: string, perche: string): string {
  const dove = /^\[\[([^\]|]+)/.exec(link)?.[1] ?? link;
  // Una parentesi quadra o una barra romperebbero il link.
  const pulito = perche
    .replace(/[[\]|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `[[${dove}${pulito && `|${pulito}`}]]`;
}

/** I nomi fra doppie parentesi quadre che non sono ancora una nota. */
export const daCreare = (t: string, ce: (link: string) => boolean): string[] => [
  ...new Set((t.match(/\[\[[^\]]+\]\]/g) ?? []).filter((l) => !ce(l)).map(destinazione)),
];
/** Il testo coi `[[link]]` ridotti al loro nome: per copiarlo fuori da Obsidian. */
export const senzaLink = (t: string): string =>
  t.replace(/!?\[\[([^\]]+)\]\]/g, (_, l: string) => {
    const [d = "", alias] = l.split("|");
    return alias ?? d.split("/").pop()!.replace("#", " ");
  });

/** I nomi di file che possono fare da immagine o da mappa. */
export const eImmagine = (path: string) => /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(path);
export const eMappa = (path: string) =>
  /\.(png|jpe?g|webp|svg|avif|atlasmap|canvas|excalidraw|excalidraw\.md)$/i.test(path);

/** Le proprietà con cui nasce una nota di questo tipo. */
export const allaNascita = (tipo: Tipo, mondo: string): Dati =>
  Object.fromEntries(Object.entries(tipo.nasce).map(([k, v]) => [k, typeof v === "string" ? rendi(v, { mondo }) : v]));
/** Se nella nota è un elenco di valori: scritto, o scelto. */
export const eElenco = (c: Campo): boolean => c.tipo === "lista" || c.tipo === "scelte";
/**
 * Un testo da mettere in un elenco. In una scelta multipla può essere una frase, con le sue virgole: si divide solo se
 * dentro c'è una delle opzioni, o se sono almeno tre voci brevi.
 */
export function aElenco(c: Campo, t: string): string[] {
  const voci = t.split(/\s*,\s*/).filter(Boolean);
  const divide =
    c.tipo === "lista" ||
    voci.some((v) => c.opzioni.some((o) => o.valore === v)) ||
    (voci.length > 2 && voci.every((v) => v.split(/\s+/).length < 4));
  return divide ? voci : t ? [t] : [];
}
/** Un valore come si legge: di una scelta, il suo nome. */
export const leggibile = (c: Campo, v: unknown): string =>
  c.tipo === "righe"
    ? leggiRighe(v)
        .map((r) => r.testo)
        .join("; ")
    : eElenco(c)
      ? lista(v).map(testo).filter(Boolean).join(", ")
      : (c.opzioni.find((o) => o.valore === testo(v))?.nome ?? testo(v));

const FENCE = "```";
const CON_BLOCCO = ["sessione", "scontro", "tabella"];
/**
 * Dà un tipo a una nota che non l'ha: aggiunge la proprietà, la scheda e i legami. Quello che c'era
 * scritto resta com'era, proprietà comprese.
 */
/** Se a una nota del mondo manca il blocco della sua scheda, per esempio perché è stato cancellato. */
export const senzaScheda = (nota: string, tipo: string): boolean =>
  !nota.includes(`${FENCE}gdr-${CON_BLOCCO.includes(tipo) ? tipo : "scheda"}`);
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
 * Il testo di una nota nuova: frontmatter corto, la scheda, spazio per scrivere, i legami. La riga
 * vuota in testa non è estetica: Obsidian apre la nota col cursore lì, e su un blocco mostrerebbe il codice.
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
