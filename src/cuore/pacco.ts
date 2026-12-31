// PACCO: un'avventura con le sue note, in un file da dare a un altro master. Qui si prepara ogni nota per partire, e si
// controlla quello che arriva: il file viene da fuori, e non deve poter scrivere altro che note del mondo e immagini.
import { parseDocument } from "yaml";
import { DEL_GRUPPO, LISTE } from "./campagne";
import { destinazione, eImmagine, nomeFile } from "./modello";
import { cambiaBlocchi, cambiaValore } from "./rinomina";
import { lista, oggetto, testo, type Dati } from "./valori";

export type NotaPacco = { tipo: string; nome: string; testo: string };
export type Figura = { nome: string; dati: string };
export type Pacco = { nome: string; gioco: string; note: NotaPacco[]; immagini: Figura[] };

/** Quello che è successo a un gruppo, o che lega la nota al vault da cui parte. */
const RESTA = new Set<string>([
  ...DEL_GRUPPO,
  ...Object.values(LISTE),
  ...["campagna", "campaign", "atlas-id", "azgaar", "mosso_il", "stato_dal", "fermato", "storico", "passi", "pe_dati"],
  ...["spartito", "tracce", "aggiunte", "esito", "position"],
]);
const DEL_VIAGGIO = ["gruppi", "visti", "qui", "ore", "strada", "passo"];

const FM = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
/** Una riga spuntata torna da fare, un avanzamento torna a zero. */
const daCapo = (v: unknown): unknown =>
  Array.isArray(v)
    ? lista(v).map((x) =>
        typeof x === "string" ? x.replace(/^\[x\]\s+/i, "").replace(/^\[\d+\/(\d+)\]/, "[0/$1]") : x,
      )
    : v;

/**
 * Una nota pronta a partire. `dove` dice come si chiama dall'altra parte la cosa a cui porta un link, o null se non parte:
 * allora nelle relazioni il legame si toglie, e nel testo resta il nome.
 */
export function prepara(
  tipo: string,
  nota: string,
  relazioni: ReadonlySet<string>,
  dove: (link: string) => string | null,
): string {
  const m = FM.exec(nota),
    fm = m ? oggetto(parseDocument(m[1]!).toJS()) : {},
    corpo = m ? nota.slice(m[0].length) : nota,
    parti = (t: string) =>
      t.replace(
        /(!?)\[\[([^\]|#]+)([^\]|]*)(?:\|([^\]]*))?\]\]/g,
        (_, fuori, l: string, resto: string, detto?: string) => {
          const nuovo = dove(l.trim());
          if (nuovo) return `${fuori}[[${nuovo}${resto}${detto === undefined ? "" : `|${detto}`}]]`;
          return fuori ? "" : detto || l.trim().split("/").pop()!;
        },
      ),
    tutto = (v: unknown): unknown =>
      typeof v === "string"
        ? parti(v)
        : Array.isArray(v)
          ? v.map(tutto)
          : v && typeof v === "object"
            ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tutto(x)]))
            : v;
  const out: Dati = {};
  for (const [k, v] of Object.entries(fm)) {
    if (RESTA.has(k)) continue;
    if (relazioni.has(k)) {
      const sue = lista(v).filter((x) => dove(destinazione(x)));
      if (sue.length) out[k] = tutto(sue);
    } else if (k === "immagine" || k === "mappa" || k === "image") {
      const nuova = dove(destinazione(v) || testo(v));
      if (nuova) out[k] = k === "image" ? nuova : `[[${nuova}]]`;
    } else out[k] = daCapo(tutto(v));
  }
  if (out.esagoni) out.esagoni = true;
  if (tipo === "avventura") out.stato = "in preparazione";
  if (tipo === "missione") out.status = "hidden";
  const doc = parseDocument("{}");
  doc.contents = doc.createNode(out) as never;
  return `---\n${doc.toString({ lineWidth: 0 })}---\n${senzaViaggio(parti(corpo))}`;
}
/** La mappa a esagoni parte senza quello che un gruppo ha esplorato. */
const senzaViaggio = (corpo: string): string =>
  corpo.replace(/^(```gdr-esagoni[^\n]*\n)([\s\S]*?)(^```)/m, (tutto, apre: string, dentro: string, chiude: string) => {
    const d = parseDocument(dentro);
    if (d.errors.length) return tutto;
    for (const k of DEL_VIAGGIO) d.delete(k);
    return apre + d.toString({ lineWidth: 0 }) + chiude;
  });

export const scriviPacco = (p: Pacco): string =>
  JSON.stringify({ formato: "gdr-avventura", versione: 1, ...p }, null, 1);

/** Un nome di file che non può nascondersi né uscire dalla sua cartella. */
const pulito = (nome: string) => nomeFile(nome).replace(/^[.\s]+/, "");
export const ePacco = (json: string): boolean => /^\s*\{\s*"formato"\s*:\s*"gdr-avventura"/.test(json);
/** Legge un pacco; lancia un errore leggibile se non lo è. I nomi si ripuliscono: niente cartelle, niente file nascosti. */
export function leggiPacco(json: string, tipi: ReadonlySet<string>): Pacco & { sconosciute: number } {
  let g: Dati;
  try {
    g = oggetto(JSON.parse(json));
  } catch {
    throw new Error("non è un file JSON valido");
  }
  if (g.formato !== "gdr-avventura") throw new Error("non è un'avventura di GDR");
  if (Number(g.versione) > 1) throw new Error("è per una versione più nuova del plugin");
  const visti = new Set<string>(),
    nuovo = (nome: string) => !!nome && !visti.has(nome.toLowerCase()) && !!visti.add(nome.toLowerCase());
  const tutte = lista(g.note)
    .map(oggetto)
    .map((x) => ({
      tipo: testo(x.tipo),
      nome: pulito(testo(x.nome)),
      testo: typeof x.testo === "string" ? x.testo : testo(x.testo),
    }));
  const note = tutte.filter((x) => tipi.has(x.tipo) && x.testo.startsWith("---") && nuovo(x.nome));
  if (!note.length) throw new Error("non contiene note");
  return {
    nome: testo(g.nome),
    gioco: testo(g.gioco),
    note,
    immagini: lista(g.immagini)
      .map(oggetto)
      .map((x) => {
        const [, base = "", est = ""] = /^(.*)\.([a-z0-9]+)$/i.exec(testo(x.nome)) ?? [];
        return { nome: `${pulito(base)}.${est.toLowerCase()}`, dati: testo(x.dati) };
      })
      .filter((x) => eImmagine(x.nome) && x.nome.length > 5 && /^[A-Za-z0-9+/=]+$/.test(x.dati) && nuovo(x.nome)),
    sconosciute: tutte.length - note.length,
  };
}

/** Una nota arrivata: i link seguono i nomi nuovi, e le proprietà del vault di qui prendono il posto delle sue. */
export function accogli(nota: string, nomi: ReadonlyMap<string, string>, qui: Dati): string {
  const cambia = (l: string) => nomi.get(l.toLowerCase()) ?? null,
    m = FM.exec(nota);
  if (!m) return nota;
  const fm = cambiaValore({ ...oggetto(parseDocument(m[1]!).toJS()), ...qui }, cambia),
    doc = parseDocument("{}");
  doc.contents = doc.createNode(fm) as never;
  // Prima i blocchi, dove uno YAML va riscritto; poi la prosa.
  const corpo = cambiaBlocchi(nota.slice(m[0].length), cambia).replace(
    /\[\[([^\]|#]+)([^\]]*)\]\]/g,
    (tutto, l: string, resto: string) => (cambia(l.trim()) ? `[[${cambia(l.trim())}${resto}]]` : tutto),
  );
  return `---\n${doc.toString({ lineWidth: 0 })}---\n${corpo}`;
}
