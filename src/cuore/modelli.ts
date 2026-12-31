// MODELLI Handlebars: producono MARKDOWN, mai HTML né codice.
// Un modello può averlo scritto l'utente: si controlla quando si legge il modulo, non mentre si gioca.
import Handlebars from "handlebars";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

const hb = Handlebars.create();
/** Al posto di un valore che manca: un segno che nessuno scrive, così un trattino dell'utente resta suo. */
const MANCA = "\uE000";
const conSegno = (n: number) => (n >= 0 ? `+${n}` : String(n));
/** Un aiutante su numeri: se un valore manca o non è un numero, manca anche il risultato. */
const suNumeri =
  (f: (...n: number[]) => string | number) =>
  (...a: unknown[]) => {
    const n = a.slice(0, -1).map(numero);
    return n.some((x) => x === undefined) ? MANCA : f(...(n as number[]));
  };
const semplice = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const c_e = (v: unknown) => v !== undefined && v !== null && v !== "" && v !== MANCA;
/** Etichette e valori a coppie: quelli che mancano si saltano, etichetta compresa. */
const etichettati =
  (fra: string) =>
  (...a: unknown[]) => {
    const pezzi: string[] = [];
    for (let i = 0; i + 1 < a.length - 1; i += 2)
      if (c_e(a[i + 1])) pezzi.push(`**${testo(a[i])}** ${testo(a[i + 1])}`);
    return pezzi.join(fra);
  };
const AIUTANTI = {
  mod: suNumeri((p) => conSegno(Math.floor((p - 10) / 2))),
  segno: suNumeri(conSegno),
  piu: suNumeri((a, b) => a + b),
  meno: suNumeri((a, b) => a - b),
  per: suNumeri((a, b) => a * b),
  uguale: (a: unknown, b: unknown) => a === b,
  fila: etichettati(" · "),
  righe: etichettati("\n"),
  // `12/20`; un numero solo se sono uguali o se uno dei due manca.
  su: (a: unknown, b: unknown) =>
    c_e(a) && c_e(b) && a !== b ? `${testo(a)}/${testo(b)}` : c_e(a) ? a : c_e(b) ? b : MANCA,
  // `21 (6d6)`; senza la nota, solo il valore.
  nota: (a: unknown, b: unknown) => (c_e(a) && c_e(b) ? `${testo(a)} (${testo(b)})` : c_e(a) ? a : MANCA),
  massimo: suNumeri((a, b) => Math.max(a, b)),
  oppure: (a: unknown, b: unknown) => (c_e(a) ? a : b),
  se: (si: unknown, a: unknown, b: unknown) => (si ? a : b),
  // Se un testo contiene una parola: `ha da.proprieta "accurata"`.
  ha: (t: unknown, parola: unknown) => testo(t).toLowerCase().includes(testo(parola).toLowerCase()),
  // Il valore di un campo di questa scheda, dal nome con cui lo si dice: «Intelligenza».
  mio(this: Dati, nome: unknown) {
    const k = semplice(testo(nome)),
      trovato = Object.keys(this).find((x) => semplice(x) === k);
    return k && trovato ? this[trovato] : MANCA;
  },
  // `14 + mod DES (max 2)` coi numeri di questa scheda; `+2` resta un'aggiunta.
  calcola(this: Dati, formula: unknown) {
    const f = testo(formula);
    if (/^\+?\d+$/.test(f)) return f;
    const m = /^(\d+)\s*\+\s*(?:mod\s+)?(\p{L}{3,})\.?(?:\s*\(max\s*(\d+)\))?$/iu.exec(f);
    const k = m && Object.keys(this).find((x) => semplice(x).startsWith(semplice(m[2]!)));
    const punteggio = k ? numero(this[k]) : undefined;
    if (!m || punteggio === undefined) return MANCA;
    return Number(m[1]) + Math.min(m[3] ? Number(m[3]) : Infinity, Math.floor((punteggio - 10) / 2));
  },
  // `1d8 tagliente` con un bonus: `1d8 + 3 tagliente`.
  col_bonus: (danno: unknown, bonus: unknown) => {
    const n = numero(bonus);
    if (!c_e(danno) || n === undefined) return MANCA;
    return testo(danno).replace(/^(\d*d\d+|\d+)/, (d) => (n ? `${d} ${n > 0 ? "+" : "-"} ${Math.abs(n)}` : d));
  },
  // Nomi che si aprono nel catalogo, separati da virgole.
  dal_catalogo: (t: unknown) =>
    c_e(t)
      ? testo(t)
          .split(",")
          .map((x) => `\`voce: ${x.trim()}\``)
          .join(", ")
      : MANCA,
  coppie: (v: unknown) =>
    Object.entries(oggetto(v))
      .map(([k, n]) => `${k} ${numero(n) === undefined ? testo(n) : conSegno(numero(n)!)}`)
      .join(", "),
  voci: (titolo: unknown, v: unknown) => {
    const voci = lista(v).map(oggetto);
    return voci.length
      ? [`### ${testo(titolo)}`, ...voci.map((x) => `**${testo(x.nome)}.** ${testo(x.testo)}`)].join("\n\n")
      : "";
  },
};
hb.registerHelper({ ...AIUTANTI, helperMissing: () => MANCA });
for (const inutile of ["log", "lookup"]) hb.unregisterHelper(inutile);

const compilati = new Map<string, Handlebars.TemplateDelegate>();
function applica(modello: string, dati: Dati): string {
  let t = compilati.get(modello);
  if (!t) {
    if (compilati.size > 200) compilati.clear();
    compilati.set(modello, (t = hb.compile(modello, { noEscape: true })));
  }
  return t(dati);
}
/** Il testo; un valore che manca si vede come trattino, non come un buco nella frase. */
export const rendi = (modello: string, dati: Dati): string => applica(modello, dati).replaceAll(MANCA, "\u2014");
/** Come `rendi`, ma null se un valore manca: un tiro a metà non si propone. */
export function rendiCompleto(modello: string, dati: Dati): string | null {
  const r = applica(modello, dati).trim();
  return r === "" || r.includes(MANCA) ? null : r;
}

const BLOCCHI = new Set(["if", "unless", "each", "with"]);
/** Che cosa non va in un modello: errori di scrittura, campi e aiutanti che non esistono. */
export function controlla(modello: string, campi: string[]): string[] {
  let albero: hbs.AST.Program;
  try {
    albero = hb.parse(modello);
  } catch (e) {
    const riga = /line (\d+)/.exec((e as Error).message)?.[1] ?? "?";
    return [
      `il modello ha un errore di sintassi alla riga ${riga}: verificare le parentesi {{ }} e i blocchi {{#if}}…{{/if}}`,
    ];
  }
  const guai = new Set<string>();
  const noti = new Set(campi);
  const campo = (x: hbs.AST.Expression): void => {
    if (x.type === "SubExpression") return chiamata(x as hbs.AST.SubExpression);
    if (x.type !== "PathExpression") return;
    const { original, data, depth } = x as hbs.AST.PathExpression;
    // `abilita.Percezione`: di un campo a coppie conta il campo, il nome dentro lo scrive chi gioca.
    const noto = noti.has(original) || noti.has(original.split(".")[0]!);
    if (!data && !depth && original !== "this" && !noto) guai.add(`il campo «${original}» non esiste`);
  };
  const chiamata = (s: { path: hbs.AST.Expression | hbs.AST.Literal; params: hbs.AST.Expression[] }): void => {
    const nome = (s.path as hbs.AST.PathExpression).original;
    if (!s.params.length) return campo(s.path);
    if (!(nome in AIUTANTI) && !BLOCCHI.has(nome))
      guai.add(`«${nome}» non è un aiutante (${Object.keys(AIUTANTI).join(", ")})`);
    s.params.forEach(campo);
  };
  const visita = (p: hbs.AST.Program | undefined) => {
    for (const s of p?.body ?? []) {
      if (s.type === "MustacheStatement") chiamata(s as hbs.AST.MustacheStatement);
      if (s.type !== "BlockStatement") continue;
      const b = s as hbs.AST.BlockStatement;
      chiamata(b);
      // Dentro `each` e `with` i nomi sono quelli dell'elemento: non si possono controllare da qui.
      if (!["each", "with"].includes(b.path.original)) visita(b.program);
      visita(b.inverse);
    }
  };
  visita(albero);
  return [...guai];
}
