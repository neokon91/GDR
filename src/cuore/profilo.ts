/** @file Etichette ricavate dalla combinazione degli assi, secondo `dati/modello/profili.yaml`. */
import { ammette, cheCose, perGenere, riguarda, type Campo, type Tipo } from "./modello";
import { lista, numero, testo, type Dati } from "./valori";

export type Etichetta = { nome: string; chiede: string; assi: { campo: Campo; valore: number }[] };
/** Numero massimo di etichette per nota. */
const QUANTE = 2;

export function etichette(tipo: Tipo, fm: Dati): Etichetta[] {
  const genere = testo(fm.genere),
    che = cheCose(tipo.campi, fm);
  const buone = tipo.profili.flatMap((r) => {
    if (!ammette(r.per, [genere])) return [];
    const assi = r.se.flatMap(({ asse, verso, soglia }) => {
      const valore = numero(fm[asse]),
        campo = tipo.campi.find((c) => c.chiave === asse);
      // Ignora i valori residui di un genere precedente.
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
  // Priorità: numero di assi spiegati, valori più estremi, specificità per il genere.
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

/** Valori non espressi dalle etichette, dai più estremi. */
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
/** Profilo in una riga, per stampe ed elenchi. */
export function inRiga(tipo: Tipo | undefined, fm: Dati): string {
  if (!tipo) return "";
  const dette = etichette(tipo, fm);
  return [...dette.map((e) => e.nome), ...restanti(tipo, fm, dette)].join(", ");
}

/**
 * Profilo per la selezione delle voci: gli assi non previsti dal genere valgono `null` ed escludono le voci relative.
 */
export function perLeVoci(tipo: Tipo | undefined, fm: Dati): Dati {
  if (!tipo) return fm;
  const che = cheCose(tipo.campi, fm);
  return {
    ...fm,
    ...Object.fromEntries(tipo.campi.filter((c) => c.asse && !riguarda(c, che)).map((c) => [c.chiave, null])),
  };
}

const RAMO = "profilo/";
/** Esempio: «regia nell'ombra» diventa `profilo/regia-nell-ombra`. */
export const tagDi = (nome: string): string =>
  RAMO +
  nome
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
/**
 * Tag della nota aggiornati al profilo corrente; `null` se invariati. Gli altri tag, compresa la loro forma, sono
 * conservati.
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
