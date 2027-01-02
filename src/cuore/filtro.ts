/** @file Filtri sulle note: condizioni, valutazione e serializzazione del blocco `gdr-elenco`. */
import { piano } from "./catalogo";
import { nomeAttuale } from "./migrazioni";
import { senzaLink, type Campo, type Relazione } from "./modello";
import { lista, numero, oggetto, pieno, testo, type Dati } from "./valori";

/** Operatori di confronto. Le chiavi sono scritte nei blocchi e non devono cambiare. */
export const CONFRONTI = {
  uguale: "è",
  diverso: "non è",
  contiene: "contiene",
  almeno: "almeno",
  al_massimo: "al massimo",
  dentro: "è, anche indirettamente",
  compilato: "è indicato",
  vuoto: "non è indicato",
} as const;
export type Confronto = keyof typeof CONFRONTI;
export type Condizione = { campo: string; come: Confronto; valore: string };
export type Filtro = {
  tipo: string;
  dove: Condizione[];
  /** Colonne aggiuntive. */
  mostra: string[];
  ordina: string;
  /** Ordine decrescente. */
  rovescia: boolean;
};
/** Criterio di filtro: campo, relazione in una direzione o valore comune a tutte le note. */
export type Criterio = {
  chiave: string;
  nome: string;
  specie: "scelta" | "scelte" | "grado" | "numero" | "si_no" | "legame" | "testo";
  opzioni: { valore: string; nome: string }[];
  /** Relazione percorribile attraverso note intermedie. */
  catena?: boolean;
  /** Tipi di nota ammessi all'altro capo della relazione. */
  tipi?: string[];
  campo?: Campo;
};

/** Chiavi che non corrispondono a campi. Le relazioni inverse hanno la forma `inversa.guida`. */
export const INVERSA = "inversa.";
export const COMUNI = { legame: "legame", etichetta: "etichetta", svelata: "svelata" } as const;
/** Valore che indica la nota contenente il blocco. */
export const QUESTA = "questa";

const CON: Record<Criterio["specie"], Confronto[]> = {
  scelta: ["uguale", "diverso", "compilato", "vuoto"],
  scelte: ["uguale", "diverso", "contiene", "compilato", "vuoto"],
  grado: ["almeno", "al_massimo", "uguale", "compilato", "vuoto"],
  numero: ["almeno", "al_massimo", "uguale", "compilato", "vuoto"],
  si_no: ["uguale"],
  legame: ["uguale", "diverso", "compilato", "vuoto"],
  testo: ["contiene", "compilato", "vuoto"],
};
export const confrontiDi = (c: Criterio): Confronto[] =>
  c.catena
    ? ["dentro", ...CON.legame]
    : c.campo?.libera && c.specie === "scelta"
      ? [...CON.scelte]
      : c.chiave === COMUNI.etichetta
        ? ["uguale", "diverso"]
        : CON[c.specie];
export const senzaValore = (x: Confronto): boolean => x === "compilato" || x === "vuoto";

const SPECIE: Partial<Record<Campo["tipo"], Criterio["specie"]>> = {
  scelta: "scelta",
  scelte: "scelte",
  numero: "numero",
  si_no: "si_no",
};
const daCampo = (c: Campo): Criterio => ({
  chiave: c.chiave,
  nome: c.poli.length ? c.poli.join(" – ") : c.etichetta,
  specie: c.poli.length ? "grado" : (SPECIE[c.tipo] ?? "testo"),
  opzioni: c.opzioni,
  campo: c,
});

/** Criteri disponibili per un tipo: campi, campi del gioco, relazioni nelle due direzioni e valori comuni. */
export function criteri(
  tipo: string,
  campi: Campo[],
  delGioco: Campo[],
  relazioni: Relazione[],
  etichette: string[],
): Criterio[] {
  const va = (tt: string[]) => !tipo || !tt.length || tt.includes(tipo);
  const visti = new Set<string>();
  return [
    ...[...campi, ...delGioco].filter((c) => c.tipo !== "coppie" && c.tipo !== "voci").map(daCampo),
    ...relazioni.flatMap((r): Criterio[] => {
      const nome = r.per[tipo]?.etichetta ?? r.etichetta,
        capi = { specie: "legame" as const, opzioni: [] };
      return [
        ...(va(r.da) ? [{ ...capi, chiave: r.id, nome, catena: r.catena, tipi: r.a }] : []),
        // Le relazioni simmetriche sono elencate una sola volta.
        ...(va(r.a) && r.inversa !== r.etichetta
          ? [{ ...capi, chiave: INVERSA + r.id, nome: r.inversa, tipi: r.da }]
          : []),
      ];
    }),
    { chiave: COMUNI.legame, nome: "Un legame qualsiasi", specie: "legame" as const, opzioni: [] },
    ...(etichette.length
      ? [
          {
            chiave: COMUNI.etichetta,
            nome: "Etichetta del profilo",
            specie: "scelta" as const,
            opzioni: etichette.map((x) => ({ valore: x, nome: x })),
          },
        ]
      : []),
    { chiave: COMUNI.svelata, nome: "Pubblicata per i giocatori", specie: "si_no" as const, opzioni: [] },
  ].filter((c) => !visti.has(c.chiave) && visti.add(c.chiave));
}

/** Dati di una nota usati nella valutazione. Le note collegate sono identificate dal percorso. */
export type Guardata = {
  dati: Dati;
  etichette: string[];
  /** Note collegate per ogni relazione, `id` o `inversa.id`. */
  legami: Record<string, string[]>;
  /** Come `legami`, con le note raggiungibili indirettamente. */
  catene: (relazione: string) => string[];
};

/** Posizione di un valore in una scala, o valore numerico. */
const grado = (c: Criterio, v: unknown): number | undefined => {
  if (c.specie === "numero") return numero(v);
  const i = c.opzioni.findIndex((o) => o.valore === testo(v));
  return i < 0 ? undefined : i;
};

const detto = (v: unknown): boolean => pieno(v) && !(Array.isArray(v) && !v.length);

/** Valuta una condizione. `a` è il percorso della nota indicata, se il valore è una nota. */
export function soddisfa(g: Guardata, c: Criterio, x: Condizione, a = ""): boolean {
  if (c.specie === "legame") {
    const suoi =
      x.come === "dentro"
        ? g.catene(c.chiave)
        : c.chiave === COMUNI.legame
          ? Object.values(g.legami).flat()
          : (g.legami[c.chiave] ?? []);
    if (x.come === "compilato") return suoi.length > 0;
    if (x.come === "vuoto") return !suoi.length;
    const ce = !!a && suoi.includes(a);
    return x.come === "diverso" ? !ce : ce;
  }
  if (c.chiave === COMUNI.etichetta) {
    const ce = g.etichette.includes(x.valore);
    return x.come === "diverso" ? !ce : ce;
  }
  const v = g.dati[c.chiave];
  if (c.specie === "si_no") return (v === true) === (x.valore !== "no");
  if (x.come === "compilato") return detto(v);
  if (x.come === "vuoto") return !detto(v);
  if (x.come === "almeno" || x.come === "al_massimo") {
    const suo = grado(c, v),
      soglia = grado(c, x.valore);
    return suo !== undefined && soglia !== undefined && (x.come === "almeno" ? suo >= soglia : suo <= soglia);
  }
  if (x.come === "contiene")
    return piano(senzaLink(lista(v).map(testo).join(" ") || testo(v))).includes(piano(x.valore));
  const uguale =
    c.specie === "scelte"
      ? lista(v).some((y) => testo(y) === x.valore)
      : c.specie === "numero"
        ? numero(v) === numero(x.valore)
        : testo(v) === x.valore;
  return x.come === "diverso" ? !uguale : uguale;
}

/** Le condizioni prive di valore sono ignorate. */
export const completa = (x: Condizione): boolean => senzaValore(x.come) || x.valore.trim() !== "";

/**
 * Applica tutte le condizioni. Più uguaglianze sullo stesso campo sono alternative; gli altri confronti sono
 * cumulativi.
 */
export function passa(quali: Condizione[], prova: (x: Condizione) => boolean): boolean {
  const pronte = quali.filter(completa),
    scelte = (x: Condizione) => x.come === "uguale" || x.come === "dentro";
  return pronte.every((x) => (scelte(x) ? pronte.some((y) => scelte(y) && y.campo === x.campo && prova(y)) : prova(x)));
}

const eConfronto = (x: string): x is Confronto => Object.hasOwn(CONFRONTI, x);
/** Legge un filtro dal blocco, ignorando le parti non valide. */
export function leggiFiltro(d: Dati): Filtro {
  const ordina = nomeAttuale(testo(d.ordina));
  return {
    tipo: testo(d.tipo),
    dove: lista(d.dove).flatMap((x): Condizione[] => {
      const { campo, come, valore } = oggetto(x),
        c = testo(come) || "uguale";
      // In YAML `valore: sì` può essere interpretato come booleano.
      const v = valore === true ? "si" : valore === false ? "no" : testo(valore);
      return testo(campo) && eConfronto(c) ? [{ campo: nomeAttuale(testo(campo)), come: c, valore: v }] : [];
    }),
    mostra: lista(d.mostra).map(testo).filter(Boolean).map(nomeAttuale),
    ordina,
    rovescia: d.rovescia === true,
  };
}
/** Serializza solo i valori significativi. */
export function scriviFiltro(f: Filtro): Dati {
  return {
    ...(f.tipo && { tipo: f.tipo }),
    ...(f.dove.length && {
      dove: f.dove.map((x) => ({
        campo: x.campo,
        come: x.come,
        ...(!senzaValore(x.come) && { valore: x.valore }),
      })),
    }),
    ...(f.mostra.length && { mostra: f.mostra }),
    ...(f.ordina && { ordina: f.ordina }),
    ...(f.rovescia && { rovescia: true }),
  };
}
