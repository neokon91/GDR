// MODELLO: tipi di nota, relazioni e moduli di gioco. Tutto viene da YAML; qui si legge e si controlla.
import { parse, stringify } from "yaml";
import { controlla, rendi } from "./modelli";
import { lista, oggetto, testo, type Dati } from "./valori";

export type Campo = {
  chiave: string;
  etichetta: string;
  tipo: "testo" | "numero" | "si_no" | "scelta" | "coppie" | "voci";
  /** Le scelte: che cosa si scrive nella nota, e come si legge. */
  opzioni: { valore: string; nome: string }[];
  segreto: boolean;
  /** Sta sotto questa chiave, insieme ad altri. */
  gruppo: string;
};
export type Tipo = {
  id: string;
  nome: string;
  icona: string;
  cartella: string;
  domanda: string;
  campi: Campo[];
  /** La proprietà che dice quando: mette la nota nella cronologia. */
  data: string;
  /** Se può avere un orologio che avanza. */
  orologio: boolean;
  /** Proprietà con cui nasce; `{{mondo}}` è il nome del mondo. */
  nasce: Dati;
};
export type Relazione = {
  id: string;
  etichetta: string;
  inversa: string;
  da: string[];
  a: string[];
  svelabile: boolean;
};
export type Prova = { nome: string; formula: string; riesce: string };
export type Modulo = {
  id: string;
  nome: string;
  dado: string;
  campi: Record<string, Campo[]>;
  tiri: Record<string, Prova[]>;
  schede: Record<string, string>;
  /** I tipi le cui note sono anche statblock di Atlas, e con quale modello. */
  statblock: Record<string, string>;
  scontro: { punti: string; massimo: string; nome: string; iniziativa: string };
};
export type Modello = { tipi: Tipo[]; relazioni: Relazione[] };

const ID = /^[a-z][a-z0-9_]*$/;
const TIPI_CAMPO = new Set(["testo", "numero", "si_no", "scelta", "coppie", "voci"]);
/** Le chiavi del frontmatter che il nucleo usa per sé: un campo non può chiamarsi così. */
const RISERVATE = new Set([
  "tipo",
  "gioco",
  "immagine",
  "tags",
  "aliases",
  "cssclasses",
  "numero",
  "svelata",
  "mappa",
  "vecchio_gdr",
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
  "fermato",
  "atlas-type",
  "atlas-id",
  "campaign",
]);

function campi(v: unknown, dove: string, guai: string[]): Campo[] {
  const out: Campo[] = [];
  for (const [chiave, x] of Object.entries(oggetto(v))) {
    const c = oggetto(x),
      tipo = testo(c.tipo) || "testo";
    if (!ID.test(chiave) || RISERVATE.has(chiave)) {
      guai.push(`${dove}: il campo «${chiave}» ha un nome non valido o riservato`);
      continue;
    }
    if (!TIPI_CAMPO.has(tipo)) {
      guai.push(`${dove}.${chiave}: tipo «${tipo}» sconosciuto (testo, numero, si_no, scelta, coppie, voci)`);
      continue;
    }
    const opzioni = Array.isArray(c.opzioni)
      ? c.opzioni
          .map(testo)
          .filter(Boolean)
          .map((x) => ({ valore: x, nome: x }))
      : Object.entries(oggetto(c.opzioni)).map(([valore, nome]) => ({ valore, nome: testo(nome) || valore }));
    if (tipo === "scelta" && !opzioni.length) {
      guai.push(`${dove}.${chiave}: una scelta vuole le sue opzioni`);
      continue;
    }
    out.push({
      chiave,
      etichetta: testo(c.etichetta) || chiave,
      tipo: tipo as Campo["tipo"],
      opzioni,
      segreto: c.segreto === true,
      gruppo: testo(c.in),
    });
  }
  return out;
}

/** Fonde due oggetti YAML: le mappe per chiave, i capi di una relazione si sommano, il resto lo decide il secondo. */
function fondi(a: Dati, b: Dati): Dati {
  const out: Dati = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const x = out[k];
    out[k] =
      (k === "da" || k === "a") && Array.isArray(x)
        ? [...new Set([...x, ...lista(v)])]
        : v && x && typeof v === "object" && typeof x === "object" && !Array.isArray(v) && !Array.isArray(x)
          ? fondi(x as Dati, v as Dati)
          : v;
  }
  return out;
}

/** Il modello del nucleo, coi pacchetti accesi e il file dell'utente sopra. I guai si raccolgono: una riga sbagliata non spegne il resto. */
export function leggiModello(base: string, utente: string | null, guai: string[], pacchetti: string[] = []): Modello {
  let extra: Dati = {};
  if (utente) {
    try {
      extra = oggetto(parse(utente));
    } catch (e) {
      guai.push(`_gdr/tipi.yaml: ${(e as Error).message.split("\n")[0]}`);
    }
  }
  const grezzo = fondi(
    pacchetti.reduce((m, p) => fondi(m, oggetto(parse(p))), oggetto(parse(base))),
    extra,
  );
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
    tipi.push({
      id,
      nome,
      icona: testo(t.icona) || "file",
      cartella,
      domanda: testo(t.domanda),
      campi: campi(t.campi, id, guai),
      data: testo(t.data),
      orologio: t.orologio === true,
      nasce: oggetto(t.nasce),
    });
  }
  const noti = new Set(tipi.map((t) => t.id));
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
      id,
      etichetta,
      inversa: testo(r.inversa) || etichetta,
      da: capi(r.da),
      a: capi(r.a),
      svelabile: r.svelabile === true,
    });
  }
  return { tipi, relazioni };
}

/** Un modulo di gioco; null (con la ragione nei guai) se non si può usare. */
export function leggiModulo(yaml: string, file: string, guai: string[]): Modulo | null {
  let g: Dati;
  try {
    g = oggetto(parse(yaml));
  } catch (e) {
    guai.push(`${file}: ${(e as Error).message.split("\n")[0]}`);
    return null;
  }
  const id = testo(g.id);
  if (!ID.test(id)) {
    guai.push(`${file}: manca un id valido`);
    return null;
  }
  const s = oggetto(g.scontro);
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
  const iniziativa = testo(s.iniziativa);
  return {
    id,
    nome: testo(g.nome) || id,
    dado: testo(g.dado) || "1d20",
    campi: campiPerTipo,
    tiri: perTipo(g.tiri, (x, t) =>
      lista(x)
        .map(oggetto)
        .map((p) => ({ nome: testo(p.nome), formula: testo(p.formula), riesce: testo(p.riesce) }))
        .filter(
          (p) =>
            p.nome && p.formula && buono(p.formula, t, `tiro «${p.nome}»`) && buono(p.riesce, t, `tiro «${p.nome}»`),
        ),
    ),
    schede: perTipo(g.schede, (x, t) => (buono(testo(x), t, `scheda ${t}`) ? testo(x) : "")),
    statblock: perTipo(g.statblock, testo),
    scontro: {
      punti: testo(s.punti),
      massimo: testo(s.punti_max),
      nome: testo(s.nome_punti) || "Punti",
      iniziativa: buono(iniziativa, "personaggio", "iniziativa") ? iniziativa : "",
    },
  };
}

/** Le relazioni che si possono scrivere fra due tipi, da ciascuno dei due capi. */
export function relazioniFra(m: Modello, da: string, a: string): { relazione: Relazione; inversa: boolean }[] {
  const out: { relazione: Relazione; inversa: boolean }[] = [];
  for (const relazione of m.relazioni) {
    const dritta = relazione.da.includes(da) && relazione.a.includes(a);
    if (dritta) out.push({ relazione, inversa: false });
    // Una relazione simmetrica (stessa etichetta nei due versi) si propone una volta sola.
    if (relazione.da.includes(a) && relazione.a.includes(da) && !(dritta && relazione.etichetta === relazione.inversa))
      out.push({ relazione, inversa: true });
  }
  return out;
}

/** Un nome che va bene come file su ogni sistema, e che un [[link]] sa raggiungere. */
export function nomeFile(nome: string): string {
  return nome
    .replace(/[\\/:*?"<>|#^[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "")
    .trim()
    .slice(0, 120);
}

/** Il percorso di un link del frontmatter: `[[Aster|la città]]` -> `Aster`. */
export function destinazione(link: unknown): string {
  const t = testo(link),
    m = /^\[\[([^\]|#]+)/.exec(t);
  return (m?.[1] ?? t).trim();
}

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
/** Un valore come si legge: di una scelta, il suo nome. */
export const leggibile = (c: Campo, v: unknown): string =>
  c.opzioni.find((o) => o.valore === testo(v))?.nome ?? testo(v);

const FENCE = "```";
const CON_BLOCCO = ["sessione", "scontro", "tabella"];
/**
 * Dà un tipo a una nota che non l'ha: aggiunge la proprietà, la scheda e i legami. Quello che c'era
 * scritto resta com'era, proprietà comprese.
 */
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
  return `${testa}${blocco("scheda")}\n${corpo}\n\n${blocco("legami")}`;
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
  return `---\n${fm.join("\n")}\n---\n\n\`\`\`gdr-scheda\n\`\`\`\n\n${corpo}\n\n\`\`\`gdr-legami\n\`\`\`\n`;
}
