// IL PROFILO: che cosa dicono gli assi di una nota messi insieme. Le regole sono in `dati/modello/profili.yaml`; qui si
// sceglie quali valgono. È un calcolo: nella nota ne resta al massimo un tag, che il plugin tiene aggiornato.
import { ammette, cheCose, perGenere, riguarda, type Campo, type Tipo } from "./modello";
import { lista, numero, testo, type Dati } from "./valori";

export type Etichetta = { nome: string; chiede: string; assi: { campo: Campo; valore: number }[] };
/** Più di due non sono un'etichetta: sono un elenco. */
const QUANTE = 2;

export function etichette(tipo: Tipo, fm: Dati): Etichetta[] {
  const genere = testo(fm.genere),
    che = cheCose(tipo.campi, fm);
  const buone = tipo.profili.flatMap((r) => {
    if (!ammette(r.per, [genere])) return [];
    const assi = r.se.flatMap(({ asse, verso, soglia }) => {
      const valore = numero(fm[asse]),
        campo = tipo.campi.find((c) => c.chiave === asse);
      // Un valore rimasto da quando la nota era di un altro genere non conta più.
      return campo &&
        riguarda(campo, che) &&
        valore !== undefined &&
        (verso === ">" ? valore > soglia : valore < soglia)
        ? [{ campo: perGenere(campo, genere), valore }]
        : [];
    });
    if (assi.length !== r.se.length) return [];
    return [
      {
        nome: r.nome,
        chiede: r.chiede,
        sua: r.per.some((g) => !g.startsWith("-")),
        assi,
        quanto: assi.reduce((n, x) => n + Math.abs(x.valore - 3), 0),
      },
    ];
  });
  // Prima quella che spiega più assi, poi quella coi valori più estremi, poi quella scritta per il suo genere.
  buone.sort((a, b) => b.assi.length - a.assi.length || b.quanto - a.quanto || Number(b.sua) - Number(a.sua));
  const out: Etichetta[] = [],
    presi = new Set<string>();
  for (const { nome, chiede, assi } of buone) {
    if (out.length === QUANTE) break;
    if (assi.some((x) => presi.has(x.campo.chiave))) continue;
    for (const x of assi) presi.add(x.campo.chiave);
    out.push({ nome, chiede, assi });
  }
  return out;
}

/** I valori che le etichette non hanno già detto, dai più estremi: «forza quando serve, regole incerte». */
export function restanti(tipo: Tipo, fm: Dati, dette: Etichetta[], quanti = 3): string[] {
  const presi = new Set(dette.flatMap((e) => e.assi.map((x) => x.campo.chiave))),
    genere = testo(fm.genere),
    che = cheCose(tipo.campi, fm);
  return tipo.campi
    .flatMap((c) => {
      const v = numero(fm[c.chiave]);
      if (!c.asse || v === undefined || v === 3 || presi.has(c.chiave) || !riguarda(c, che)) return [];
      const nome = perGenere(c, genere).opzioni.find((o) => o.valore === String(v))?.nome;
      return nome ? [{ nome, quanto: Math.abs(v - 3) }] : [];
    })
    .sort((a, b) => b.quanto - a.quanto)
    .slice(0, Math.max(0, quanti - dette.length))
    .map((x) => x.nome);
}
/** Tutto in una riga, per le stampe e gli elenchi. */
export function inRiga(tipo: Tipo | undefined, fm: Dati): string {
  if (!tipo) return "";
  const dette = etichette(tipo, fm);
  return [...dette.map((e) => e.nome), ...restanti(tipo, fm, dette)].join(", ");
}

/** Il profilo con cui si scelgono le voci: gli assi che il suo genere non ha valgono `null`, e chiudono la porta alle loro. */
export function perLeVoci(tipo: Tipo | undefined, fm: Dati): Dati {
  if (!tipo) return fm;
  const che = cheCose(tipo.campi, fm);
  return {
    ...fm,
    ...Object.fromEntries(tipo.campi.filter((c) => c.asse && !riguarda(c, che)).map((c) => [c.chiave, null])),
  };
}

const RAMO = "profilo/";
/** «regia nell'ombra» → `profilo/regia-nell-ombra`. */
export const tagDi = (nome: string): string =>
  RAMO +
  nome
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
/**
 * I tag di una nota con quelli del suo profilo, e senza quelli di prima; `null` se non cambia niente. Degli altri tag non si
 * tocca nulla, nemmeno come sono scritti.
 */
export function conTag(tags: unknown, nomi: string[]): string[] | null {
  const tutti = (typeof tags === "string" ? tags.split(/[,\s]+/) : lista(tags).map(testo)).filter(Boolean),
    nudo = (t: string) => t.replace(/^#/, ""),
    voluti = nomi.map(tagDi),
    altri = tutti.filter((t) => !nudo(t).startsWith(RAMO)),
    suoi = tutti.map(nudo).filter((t) => t.startsWith(RAMO));
  if (suoi.length === voluti.length && voluti.every((t) => suoi.includes(t))) return null;
  return [...altri, ...voluti];
}
