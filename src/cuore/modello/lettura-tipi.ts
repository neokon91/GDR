/** @file Lettura e validazione di un tipo di nota: generi, campi, profili, scheda e linguette. */
import type { IdTipo } from "../entita";
import { lista, oggetto, testo, type Dati } from "../valori";
import { campoLibero } from "./campi";
import { nomeFile } from "./collegamenti";
import { assi, campi } from "./lettura-campi";
import type { Campo, Forma, Genere, Linguetta, PaginaVoce, Partenza, Profilo, Tipo } from "./tipi";

const CONDIZIONE = /^([a-z_]+)\s*([<>])\s*([1-5])$/;
/** Etichette di un tipo. Sono scartate quelle basate su un solo asse o su assi non previsti. */
function profili(v: unknown, dove: string, suoi: Campo[], guai: string[]): Profilo[] {
  return Object.entries(oggetto(v)).flatMap(([nome, x]) => {
    const r = oggetto(x);
    // Un valore vuoto nelle estensioni rimuove l'elemento.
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

const campoGenere = (generi: Genere[], domanda: string): Campo => ({
  ...campoLibero("genere", domanda || "Tipo"),
  tipo: "scelta",
  base: true,
  opzioni: generi.map((g) => ({ valore: g.nome, nome: g.nome })),
});

const COLORI = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];
const IMMAGINI = ["ritratto", "stemma", "fascia"] as const;
/** Struttura della scheda; i nomi non validi sono segnalati e ignorati. */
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

/** Formato: `vita: [nascita, morte]`, due campi del tipo. */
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

/** Note collegate creabili, disponibili anche per i tipi senza voce. */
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

/** I campi limitati ad alcuni generi devono citare generi o campi sì/no esistenti. */
function verificaGeneri(id: string, suoi: Campo[], generi: Genere[], guai: string[]) {
  const noti = new Set([...generi.map((g) => g.nome), ...suoi.filter((c) => c.tipo === "si_no").map((c) => c.chiave)]);
  for (const c of suoi)
    for (const g of [...c.per.map((x) => x.replace(/^-/, "")), ...(Array.isArray(c.base) ? c.base : [])])
      if (!noti.has(g)) guai.push(`${id}.${c.chiave}: il genere «${g}» non esiste`);
}

/** Un tipo di nota. `grezzo` è il modello non ancora interpretato, con vocabolario, assi e profili. */
export function leggiTipo(id: string, t: Dati, grezzo: Dati, guai: string[]): Tipo {
  const nome = testo(t.nome) || id,
    generi = Object.entries(oggetto(t.generi)).map(([g, d]) => ({ nome: g, descrizione: testo(d) })),
    suoi = [...campi(t.campi, id, guai, oggetto(grezzo.campi)), ...assi(t.assi, id, guai, oggetto(grezzo.assi))];
  verificaGeneri(id, suoi, generi, guai);
  if (generi.length) suoi.unshift(campoGenere(generi, testo(t.genere)));
  return {
    // I tipi definiti dall'utente sono trattati come quelli predefiniti.
    id: id as IdTipo,
    nome,
    icona: testo(t.icona) || "file",
    // La cartella resta interna al vault e priva di caratteri non ammessi.
    cartella: (testo(t.cartella) || nome).split("/").map(nomeFile).filter(Boolean).join("/"),
    famiglia: testo(t.famiglia) || "Altro",
    generi,
    campi: suoi,
    profili: profili(oggetto(grezzo.profili)[id], id, suoi, guai),
    data: testo(t.data),
    vita: arco(t.vita, id, suoi, guai),
    orologio: t.orologio === true,
    stanze: lista(t.stanze).map(testo),
    scheda: forma(t.scheda, id, oggetto(t.campi), guai),
    // Campi e relazioni sono distinti dopo il caricamento completo.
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
  };
}
