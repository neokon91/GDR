// AGGANCI: dal mondo alla scheda del gioco. Il mondo non sa di nessun gioco; ogni modulo dice, sotto `agganci`, che cosa
// prende seguendo le relazioni. Quello scritto a mano vince sempre: gli agganci riempiono i vuoti e dicono da dove viene.
// Uno statblock tiene i valori fra le proprietà, perché Atlas legge solo quelle: allora una riga (`segno`) ricorda quali
// sono arrivati da fuori, così si aggiornano con la loro fonte e non si confondono con quelli scritti a mano.
import { rendiCompleto } from "./modelli";
import type { Aggancio, Campo, Modulo } from "./modello";
import { lista, numero, oggetto, pieno, testo, type Dati } from "./valori";

/** Una nota o una voce del catalogo da cui si prende: `chi` la ritrova chi la mostra. */
export type Fonte<T> = { nome: string; gioco: Dati; chi: T };
export type Pezzo<T> = { valore: unknown; da: T };
/** Per ogni campo, i pezzi arrivati: uno solo, o tutti quelli che si uniscono. */
export type Ereditati<T> = Map<string, Pezzo<T>[]>;

export const siUnisce = (m: Modulo, c: Campo) => c.tipo === "voci" || m.uniscono.includes(c.chiave);
/** Un valore che si unisce agli altri, fatto a pezzi: le voci di un elenco, o quello che sta fra le virgole. */
export function pezzi(c: Campo, v: unknown): unknown[] {
  if (c.tipo === "voci") {
    if (typeof v === "string") return v.trim() ? [{ nome: c.etichetta, testo: v.trim() }] : [];
    return lista(v).filter((x) => testo(oggetto(x).nome) || testo(oggetto(x).testo));
  }
  return testo(v)
    .split(/,\s*(?![^()]*\))/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export const unisci = (c: Campo, vv: unknown[]): unknown => (c.tipo === "voci" ? vv : vv.map(testo).join(", "));
/** Come si riconosce uno stesso pezzo: due voci con lo stesso nome sono la stessa. */
const chiave = (v: unknown) => (v && typeof v === "object" ? testo(oggetto(v).nome) : testo(v)).toLowerCase();

const ordinato = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(ordinato)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, x]) => [k, ordinato(x)]),
        )
      : testo(v);
export const impronta = (v: unknown): string => {
  let n = 7;
  for (const x of JSON.stringify(ordinato(v))) n = (Math.imul(n, 31) + x.codePointAt(0)!) >>> 0;
  return n.toString(36);
};

/** Il segno: `velocita:1x2 lingue:aa+bb-cc`. Dopo il `-`, i pezzi che qualcuno ha tolto apposta: non tornano. */
export type Segno = Map<string, { messi: string[]; tolti: string[] }>;
export const leggiSegno = (s: unknown): Segno =>
  new Map(
    testo(s)
      .split(/\s+/)
      .filter((x) => x.includes(":"))
      .map((x) => {
        const [k, v] = x.split(":") as [string, string],
          [messi, tolti = ""] = v.split("-");
        const parti = (t = "") => t.split("+").filter(Boolean);
        return [k, { messi: parti(messi), tolti: parti(tolti) }];
      }),
  );
export const scriviSegno = (s: Segno): string =>
  [...s]
    .filter(([, x]) => x.messi.length || x.tolti.length)
    .map(([k, x]) => `${k}:${x.messi.join("+")}${x.tolti.length ? `-${x.tolti.join("+")}` : ""}`)
    .join(" ");

/** Quello che è scritto a mano: i valori della nota senza i pezzi arrivati da fuori. */
export function aMano(m: Modulo, tipo: string, scritti: Dati, segno: Segno): Dati {
  const out: Dati = {};
  for (const c of m.campi[tipo] ?? []) {
    const v = scritti[c.chiave],
      messi = segno.get(c.chiave)?.messi ?? [];
    if (!pieno(v)) continue;
    if (!siUnisce(m, c)) {
      if (!messi.includes(impronta(v))) out[c.chiave] = v;
      continue;
    }
    const suoi = pezzi(c, v).filter((x) => !messi.includes(impronta(x)));
    if (suoi.length) out[c.chiave] = unisci(c, suoi);
  }
  return out;
}

/** Tutto quello che arriva da fuori. `dai` dà le fonti di un aggancio; `come` è la voce del catalogo a cui la nota somiglia. */
export function eredita<T>(
  m: Modulo,
  tipo: string,
  mano: Dati,
  dai: (a: Aggancio) => Fonte<T>[],
  come: Fonte<T> | null,
): Ereditati<T> {
  const campi = new Map((m.campi[tipo] ?? []).map((c) => [c.chiave, c]));
  const out: Ereditati<T> = new Map();
  const metti = (k: string, valore: unknown, da: T) => {
    const c = campi.get(k);
    if (!c || !pieno(valore)) return;
    if (siUnisce(m, c)) {
      const gia = out.get(k) ?? [];
      for (const v of pezzi(c, valore))
        if (!gia.some((x) => chiave(x.valore) === chiave(v))) gia.push({ valore: v, da });
      if (gia.length) out.set(k, gia);
    } else if (!out.has(k)) {
      const v = c.tipo === "numero" ? numero(valore) : valore;
      if (pieno(v)) out.set(k, [{ valore: v, da }]);
    }
  };
  const tuttoDa = (f: Fonte<T>) => {
    // Un campo che segue il mondo (il tipo di una creatura) lo decide lei.
    for (const [k, c] of campi) if (!c.da.startsWith(`${tipo}.`)) metti(k, f.gioco[k], f.chi);
  };
  const agganci = (m.agganci[tipo] ?? []).filter(
    (a) => !a.se || testo(mano[a.se.campo]).toLowerCase().includes(a.se.contiene.toLowerCase()),
  );
  const fonti = new Map(agganci.map((a) => [a, dai(a).filter((f) => !a.serve || pieno(f.gioco[a.serve]))]));
  // Prima i valori presi così come sono; quelli calcolati li usano, e la voce del catalogo riempie quello che resta.
  for (const a of agganci)
    for (const f of fonti.get(a)!) {
      for (const [k, da] of Object.entries(a.prendi)) metti(k, da === "nome" ? f.nome : f.gioco[da], f.chi);
      if (a.tutto) tuttoDa(f);
    }
  const base: Ereditati<T> = new Map(out);
  if (come) tuttoDa(come);
  const ora = { ...valoriDi(m, tipo, out), ...mano };
  const contesto = (f: Fonte<T>) => ({ ...ora, da: { ...f.gioco, nome: f.nome } });
  for (const a of agganci) {
    const ff = fonti.get(a)!;
    if (a.voce) {
      const { campo, nome, testo: t, altrimenti } = a.voce;
      for (const f of ff) {
        const x = contesto(f),
          detto = rendiCompleto(t, x) ?? (altrimenti ? rendiCompleto(altrimenti, x) : null);
        if (detto) metti(campo, [{ nome: rendiCompleto(nome, x) ?? f.nome, testo: detto }], f.chi);
      }
    }
    // Quello che si porta addosso conta più della voce del catalogo, che ha già il suo.
    if (a.somma && ff.length && !base.has(a.somma.campo)) {
      const { campo, valore, senza, massimo } = a.somma;
      const parti = ff.flatMap((f) => {
        const v = rendiCompleto(valore, contesto(f));
        return v && numero(v) !== undefined ? [{ n: numero(v)!, piu: v.startsWith("+"), f }] : [];
      });
      if (!parti.length) continue;
      const meglio = parti.filter((x) => !x.piu).sort((x, y) => y.n - x.n)[0],
        nudo = numero(rendiCompleto(senza, { ...ora, da: {} }) ?? "");
      const inizio = meglio?.n ?? nudo;
      if (inizio === undefined) continue;
      const totale = parti.filter((x) => x.piu).reduce((n, x) => n + x.n, inizio);
      out.set(campo, [{ valore: Math.min(massimo ?? Infinity, totale), da: (meglio ?? parti[0]!).f.chi }]);
    }
  }
  return out;
}
function valoriDi<T>(m: Modulo, tipo: string, e: Ereditati<T>): Dati {
  return Object.fromEntries(
    (m.campi[tipo] ?? []).flatMap((c) => {
      const pp = e.get(c.chiave);
      return pp?.length
        ? [
            [
              c.chiave,
              siUnisce(m, c)
                ? unisci(
                    c,
                    pp.map((x) => x.valore),
                  )
                : pp[0]!.valore,
            ],
          ]
        : [];
    }),
  );
}

export type Insieme<T> = { valori: Dati; segno: Segno; visti: Ereditati<T> };
/** La mano e il mondo insieme. `visti` è quello che del mondo si vede davvero, `segno` serve a riconoscerlo dopo. */
export function insieme<T>(
  m: Modulo,
  tipo: string,
  scritti: Dati,
  mano: Dati,
  prima: Segno,
  ereditati: Ereditati<T>,
): Insieme<T> {
  const valori: Dati = { ...mano },
    segno: Segno = new Map(),
    visti: Ereditati<T> = new Map();
  for (const c of m.campi[tipo] ?? []) {
    const k = c.chiave,
      pp = ereditati.get(k) ?? [];
    if (!siUnisce(m, c)) {
      if (pieno(mano[k]) || !pp[0]) continue;
      valori[k] = pp[0].valore;
      segno.set(k, { messi: [impronta(pp[0].valore)], tolti: [] });
      visti.set(k, pp);
      continue;
    }
    const suoi = pezzi(c, mano[k]),
      qui = pezzi(c, scritti[k]).map(impronta),
      { messi, tolti } = prima.get(k) ?? { messi: [], tolti: [] };
    // Un pezzo che c'era, la fonte lo dà ancora, e nella nota non c'è più: l'ha tolto qualcuno, e resta tolto.
    const via = new Set([...tolti, ...messi.filter((x) => !qui.includes(x))]);
    const buoni = pp.filter((x) => !via.has(impronta(x.valore)) && !suoi.some((y) => chiave(y) === chiave(x.valore)));
    const restaVia = pp.map((x) => impronta(x.valore)).filter((x) => via.has(x));
    if (buoni.length || restaVia.length) segno.set(k, { messi: buoni.map((x) => impronta(x.valore)), tolti: restaVia });
    if (buoni.length) visti.set(k, buoni);
    const tutti = [...suoi, ...buoni.map((x) => x.valore)];
    if (tutti.length) valori[k] = unisci(c, tutti);
    else delete valori[k];
  }
  return { valori, segno, visti };
}
