// FIUMI E STRADE degli esagoni: linee da un esagono al vicino. Qui nascono, si uniscono e si seguono.
import { caso, cE, ore, percorso, posto, terrenoDi, vicini, type Esagoni, type Passo } from "./esagoni";

type Griglia = Pick<Esagoni, "colonne" | "righe" | "terreno">;
const COPPIA = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
export const tratti = (linee: string[][]): Set<string> =>
  new Set(linee.flatMap((l) => l.slice(1).map((x, i) => COPPIA(l[i]!, x))));

/** Una linea scritta a mano può saltare degli esagoni, e una disegnata tornare sui suoi passi. */
export function intera(g: { colonne: number; righe: number }, l: string[]): string[] {
  const out: string[] = [];
  for (const i of l.filter((x) => cE(g, x))) {
    if (!out.length) out.push(i);
    else if (out.at(-1) !== i) out.push(...percorso(out.at(-1)!, i));
  }
  return out;
}
/** Aggiunge una linea a quelle che ci sono: i tratti già fatti non si ripetono, e i pezzi che continuano si uniscono. */
export function aggiungi(linee: string[][], nuova: string[]): string[][] {
  const gia = tratti(linee),
    pezzi: string[][] = [];
  let ora: string[] = [];
  nuova.forEach((x, i) => {
    const prima = nuova[i - 1];
    if (prima && !gia.has(COPPIA(prima, x))) {
      gia.add(COPPIA(prima, x));
      if (!ora.length) ora = [prima];
      ora.push(x);
    } else {
      if (ora.length) pezzi.push(ora);
      ora = [];
    }
  });
  if (ora.length) pezzi.push(ora);
  const out = linee.map((l) => [...l]);
  for (const p of pezzi) {
    const segue = out.find((l) => l.at(-1) === p[0]),
      precede = out.find((l) => l[0] === p.at(-1));
    if (segue) segue.push(...p.slice(1));
    else if (precede) precede.unshift(...p.slice(0, -1));
    else out.push(p);
  }
  return out;
}
/** Toglie degli esagoni dalle linee: quella che ci passava si divide. */
export function senza(linee: string[][], via: (i: string) => boolean): string[][] {
  return linee.flatMap((l) => {
    const out: string[][] = [[]];
    for (const i of l)
      if (via(i)) out.push([]);
      else out.at(-1)!.push(i);
    return out.filter((x) => x.length > 1);
  });
}

/** La via che costa meno fra due esagoni, partenza compresa; vuota se non c'è. */
export function cammino(
  g: { colonne: number; righe: number },
  da: string,
  arrivato: (i: string) => boolean,
  costo: (da: string, a: string) => number,
): string[] {
  const quanto = new Map([[da, 0]]),
    prima = new Map<string, string>(),
    aperti = new Set([da]),
    chiusi = new Set<string>();
  while (aperti.size) {
    let i = "",
      meno = Infinity;
    for (const x of aperti) if (quanto.get(x)! < meno) [i, meno] = [x, quanto.get(x)!];
    if (!i) break;
    if (arrivato(i)) {
      const via = [i];
      while (prima.has(via[0]!)) via.unshift(prima.get(via[0]!)!);
      return via;
    }
    aperti.delete(i);
    chiusi.add(i);
    for (const v of vicini(g, i)) {
      const q = meno + costo(i, v);
      if (chiusi.has(v) || q >= (quanto.get(v) ?? Infinity)) continue;
      quanto.set(v, q);
      prima.set(v, i);
      aperti.add(v);
    }
  }
  return [];
}

// --- Fiumi ---
const MONTE = { m: 7, c: 3 } as Record<string, number>;
/** I fiumi scendono dalle montagne al mare, a una palude o fuori dalla mappa; se ne incontrano un altro ci finiscono dentro. */
export function fiumi(g: Griglia, seme: number): string[][] {
  const tira = caso(seme),
    peso = new Map<string, number>(),
    quanto = (i: string) => {
      if (!peso.has(i)) peso.set(i, 1 + (MONTE[g.terreno.get(i) ?? ""] ?? 0) + tira() * 1.5);
      return peso.get(i)!;
    },
    orlo = (i: string) => {
      const [c, r] = posto(i);
      return c === 0 || r === 0 || c === g.colonne - 1 || r === g.righe - 1;
    };
  // Nascono dai monti; dove non ce ne sono dalle colline, o da un punto qualsiasi lontano dai bordi.
  const di = (l: string) => [...g.terreno].flatMap(([i, x]) => (x === l && !orlo(i) ? [i] : [])),
    fonti =
      [di("m"), di("c")].find((x) => x.length) ??
      [...g.terreno].flatMap(([i, l]) => (l !== "a" && !orlo(i) ? [i] : [])),
    quanti = Math.max(1, Math.round((g.colonne * g.righe) / 60)),
    out: string[][] = [],
    bagnati = new Set<string>();
  for (let k = 0; k < quanti * 2 && out.length < quanti && fonti.length; k++) {
    // Fra qualche sorgente, quella col corso più lungo.
    const prove = Array.from({ length: Math.min(4, fonti.length) }, () =>
      fonti.splice(Math.floor(tira() * fonti.length), 1).at(0)!,
    ).flatMap((da) =>
      // Due sorgenti attaccate farebbero due fiumi in fila.
      bagnati.has(da) || vicini(g, da).some((v) => bagnati.has(v))
        ? []
        : [
            cammino(
              g,
              da,
              (i) => i !== da && (bagnati.has(i) || g.terreno.get(i) === "a" || (orlo(i) && g.terreno.get(i) !== "m")),
              (_, i) => quanto(i),
            ),
          ],
    );
    const via = prove.sort((a, b) => b.length - a.length)[0] ?? [];
    if (via.length < 3) continue;
    for (const i of via) bagnati.add(i);
    out.push(via);
  }
  return out;
}

// --- Strade ---
const DURO: Record<string, number> = { a: 1000, m: 6, u: 4, g: 3, f: 2.2, c: 2, d: 2, s: 3 };
/** Le strade che uniscono dei posti spendendo il meno possibile, usando quelle che ci sono già. */
export function strade(g: Griglia & { vie: string[][] }, posti: string[]): string[][] {
  let vie = g.vie;
  const uniti = new Set(posti.slice(0, 1)),
    restano = new Set(posti.slice(1));
  while (restano.size) {
    const gia = tratti(vie);
    // Dal primo che resta al più vicino di quelli già uniti; se in mezzo c'è solo mare, ci si va in barca.
    let scelto: string[] = [],
      meno = Infinity;
    const costo = (a: string, b: string) => (gia.has(COPPIA(a, b)) ? 0.2 : (DURO[g.terreno.get(b) ?? ""] ?? 1));
    for (const i of restano) {
      const via = cammino(g, i, (x) => uniti.has(x), costo),
        q = via.slice(1).reduce((s, x, k) => s + costo(via[k]!, x), 0);
      if (via.length && q < meno) [scelto, meno] = [via, q];
    }
    if (!scelto.length) break;
    restano.delete(scelto[0]!);
    uniti.add(scelto[0]!);
    if (meno < 1000) vie = aggiungi(vie, scelto);
  }
  return vie;
}
/** Da un esagono all'altro, e quante ore: dritti, o per la strada quando si fa prima. */
export function viaggio(
  g: Griglia & { vie: string[][]; km: number },
  da: string,
  a: string,
  passo: Passo,
  massimo: (terreno: string) => string | undefined,
): { via: string[]; ore: number } {
  const suVia = tratti(g.vie),
    costo = (x: string, y: string) => {
      const t = terrenoDi(g.terreno.get(y) ?? "");
      // Su una strada il terreno attorno non rallenta.
      return suVia.has(COPPIA(x, y)) ? ore(g.km, "", passo, "veloce") : ore(g.km, t, passo, massimo(t));
    },
    conta = (via: string[]) => via.slice(1).reduce((s, x, i) => s + costo(via[i]!, x), 0),
    dritta = [da, ...percorso(da, a)],
    mare = (i: string) => g.terreno.get(i) === "a";
  if (!suVia.size && !dritta.some(mare)) return { via: dritta.slice(1), ore: conta(dritta) };
  // A parità di tempo si va per la strada; una barca non sempre c'è, e finché si può si gira intorno all'acqua.
  const scelta = cammino(
    g,
    da,
    (i) => i === a,
    (x, y) => costo(x, y) * (mare(y) ? 4 : 1) * (suVia.has(COPPIA(x, y)) ? 0.95 : 1),
  );
  return { via: scelta.slice(1), ore: conta(scelta) };
}
