/** @file Fiumi e strade delle mappe a esagoni: tracciato, unione e attraversamento. */
import { caso, cE, ore, percorso, posto, terrenoDi, vicini, type Esagoni, type Passo } from "./esagoni";

type Griglia = Pick<Esagoni, "colonne" | "righe" | "terreno">;
const COPPIA = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
export const tratti = (linee: string[][]): Set<string> =>
  new Set(linee.flatMap((l) => l.slice(1).map((x, i) => COPPIA(l[i]!, x))));

/** Normalizza una linea: completa gli esagoni mancanti ed elimina i ritorni. */
export function intera(g: { colonne: number; righe: number }, l: string[]): string[] {
  const out: string[] = [];
  for (const i of l.filter((x) => cE(g, x))) {
    if (!out.length) out.push(i);
    else if (out.at(-1) !== i) out.push(...percorso(out.at(-1)!, i));
  }
  return out;
}
/** Aggiunge una linea a quelle esistenti, senza ripetere i tratti già presenti e unendo quelli contigui. */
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
/** Rimuove esagoni dalle linee, dividendo quelle interrotte. */
export function senza(linee: string[][], via: (i: string) => boolean): string[][] {
  return linee.flatMap((l) => {
    const out: string[][] = [[]];
    for (const i of l)
      if (via(i)) out.push([]);
      else out.at(-1)!.push(i);
    return out.filter((x) => x.length > 1);
  });
}

/** Percorso di costo minimo tra due esagoni, partenza compresa; vuoto se inesistente. */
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
/** I fiumi scorrono dalle montagne verso il mare, una palude, il bordo della mappa o un altro fiume. */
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
  // Sorgenti in montagna o, in mancanza, in collina o in un punto lontano dai bordi.
  const di = (l: string) => [...g.terreno].flatMap(([i, x]) => (x === l && !orlo(i) ? [i] : [])),
    fonti =
      [di("m"), di("c")].find((x) => x.length) ??
      [...g.terreno].flatMap(([i, l]) => (l !== "a" && !orlo(i) ? [i] : [])),
    quanti = Math.max(1, Math.round((g.colonne * g.righe) / 60)),
    out: string[][] = [],
    bagnati = new Set<string>();
  for (let k = 0; k < quanti * 2 && out.length < quanti && fonti.length; k++) {
    // Tra più sorgenti sceglie quella con il corso più lungo.
    const prove = Array.from({ length: Math.min(4, fonti.length) }, () =>
      fonti.splice(Math.floor(tira() * fonti.length), 1).at(0)!,
    ).flatMap((da) =>
      // Distanza minima tra le sorgenti.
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
/** Strade di costo minimo tra i luoghi indicati, con riuso di quelle esistenti. */
export function strade(g: Griglia & { vie: string[][] }, posti: string[]): string[][] {
  let vie = g.vie;
  const uniti = new Set(posti.slice(0, 1)),
    restano = new Set(posti.slice(1));
  while (restano.size) {
    const gia = tratti(vie);
    // Collega ogni luogo al più vicino già connesso; se separati dal mare, il tratto è omesso.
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
/** Percorso e ore di viaggio tra due esagoni: in linea retta, o su strada se più rapido. */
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
      // Su strada il terreno circostante non rallenta.
      return suVia.has(COPPIA(x, y)) ? ore(g.km, "", passo, "veloce") : ore(g.km, t, passo, massimo(t));
    },
    conta = (via: string[]) => via.slice(1).reduce((s, x, i) => s + costo(via[i]!, x), 0),
    dritta = [da, ...percorso(da, a)],
    mare = (i: string) => g.terreno.get(i) === "a";
  if (!suVia.size && !dritta.some(mare)) return { via: dritta.slice(1), ore: conta(dritta) };
  // A parità di tempo è preferita la strada; l'acqua è evitata quando esiste un'alternativa.
  const scelta = cammino(
    g,
    da,
    (i) => i === a,
    (x, y) => costo(x, y) * (mare(y) ? 4 : 1) * (suVia.has(COPPIA(x, y)) ? 0.95 : 1),
  );
  return { via: scelta.slice(1), ore: conta(scelta) };
}
