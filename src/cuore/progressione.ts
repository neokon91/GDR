// SALIRE DI LIVELLO: che cosa dà una classe a ogni livello, e come cambiano i numeri di chi sale. Quando cadono gli aumenti e
// chi lancia incantesimi lo dice il modulo, sotto `regole.livelli` e `regole.magia`; il resto si legge dal catalogo.
import type { Voce } from "./catalogo";
import { riga } from "./creazione";
import { modificatore } from "./giocante";
import type { Regole } from "./regole";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Livelli = { aumenti: number[]; sottoclasse: number; dono: number; massimo: number };
export type Magia = {
  /** La caratteristica con cui ogni classe lancia. */
  caratteristica: Record<string, string>;
  /** Le classi che recuperano gli slot con un riposo breve. */
  breve: string[];
  /** `pieno: mago`: gli slot di una classe scritta da chi gioca. */
  come: Record<string, string>;
};
/** Quello che un incantatore ha a un certo livello. `slot[0]` sono quelli di 1º. */
export type Lancia = { slot: number[]; trucchetti: number; preparati: number; caratteristica: string; breve: boolean };

const minuscolo = (s: unknown) => testo(s).trim().toLowerCase();
const crescita = (v: Voce | null | undefined): Dati => oggetto(v?.gioco.progressione);
export const eSottoclasse = (v: Voce): boolean => v.genere === "Classi" && v.riga.startsWith("sottoclasse");
/** Le sottoclassi di una classe, dal catalogo. */
export const sottoclassi = (voci: Voce[], classe: string): Voce[] =>
  voci.filter((v) => eSottoclasse(v) && minuscolo(v.riga.replace(/^sottoclasse,?/, "")) === minuscolo(classe));
export const classeDi = (voci: Voce[], nome: string): Voce | null =>
  voci.find((v) => v.genere === "Classi" && !eSottoclasse(v) && minuscolo(v.nome) === minuscolo(nome)) ?? null;

/** Slot, trucchetti e incantesimi preparati; `null` se la classe non lancia, o non si sa. */
export function lancia(regole: Regole, voci: Voce[], classe: string, livello: number): Lancia | null {
  const m = regole.magia,
    sua = classeDi(voci, classe);
  if (!m || !sua) return null;
  const come = m.come[minuscolo(riga(sua, "Incantatore"))],
    da = lista(crescita(sua).slot).length ? sua : come ? classeDi(voci, come) : null,
    c = crescita(da),
    i = Math.max(0, Math.min(lista(c.slot).length, livello) - 1),
    slot = testo(lista(c.slot)[i]).split(" ").filter(Boolean).map(Number);
  if (!da || !slot.length) return null;
  const nome = minuscolo(da.nome);
  return {
    slot,
    trucchetti: numero(lista(c.trucchetti)[i]) ?? 0,
    preparati: numero(lista(c.preparati)[i]) ?? 0,
    caratteristica: minuscolo(riga(sua, "Caratteristica da incantatore")) || (m.caratteristica[nome] ?? ""),
    breve: m.breve.includes(nome),
  };
}
/** Il livello più alto di incantesimo che può lanciare. */
export const finoA = (l: Lancia): number => l.slot.reduce((x, n, i) => (n ? i + 1 : x), 0);
/** Gli slot nella nota: `{ 1: 4, 2: 3 }`, solo quelli che ci sono. */
export const slotScritti = (l: Lancia | null): Record<string, number> =>
  Object.fromEntries((l?.slot ?? []).flatMap((n, i) => (n ? [[String(i + 1), n]] : [])));
/** Il livello di un incantesimo del catalogo, 0 per un trucchetto; `null` se non è un incantesimo. */
export function livelloDi(v: Voce): number | null {
  if (v.genere !== "Incantesimi") return null;
  const m = /livello (\d)/.exec(v.riga);
  return m ? Number(m[1]) : /trucchetto/i.test(v.riga) ? 0 : null;
}
/** Se una classe ha quell'incantesimo nella sua lista. Una voce che non dice di chi è, è di tutti. */
export function suo(v: Voce, classe: string): boolean {
  const di = riga(v, "Classi").toLowerCase();
  return !di || di.split(/,\s*/).includes(minuscolo(classe));
}
/** Gli incantesimi che una sottoclasse dà sempre pronti, fino a un livello. */
export const dallaSottoclasse = (v: Voce | null, livello: number): string[] =>
  [...(v?.testo ?? "").matchAll(/^\*\*(\d+)º livello\*\* (.+)$/gm)]
    .filter((m) => Number(m[1]) <= livello)
    .flatMap((m) => m[2]!.split(/,\s*/).map((x) => x.trim()))
    .filter(Boolean);

// --- Gli aumenti ---
/** Un aumento a un certo livello: +2 a una, +1 a due, oppure un talento. */
export type Aumento = { dove: string[]; talento: string };
/** I livelli in cui si sceglie un aumento, dopo `da` e fino ad `a`. */
export function aumentiFra(regole: Regole, classe: Voce | null, da: number, a: number): number[] {
  const l = regole.livelli;
  if (!l) return [];
  const suoi = lista(crescita(classe).aumenti).flatMap((x) => numero(x) ?? []);
  return [...(suoi.length ? suoi : l.aumenti), l.dono].filter((x) => x > da && x <= a).sort((x, y) => x - y);
}
/** Quanto si aggiunge a ogni caratteristica: una sola prende 2, due prendono 1 ciascuna. */
export function sommati(aa: Aumento[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { dove, talento } of aa)
    if (!talento.trim()) for (const k of dove) out[k] = (out[k] ?? 0) + (dove.length === 1 ? 2 : 1);
  return out;
}

/** I privilegi presi fra un livello e l'altro, col loro testo: della classe e della sottoclasse. */
export const privilegiFra = (
  v: Voce | null,
  da: number,
  a: number,
): { livello: number; nome: string; testo: string }[] =>
  [
    ...(v?.testo ?? "").matchAll(
      /^\*\*(\d+)º livello: ([^*]+?)\.?\*\*[ \t]*([\s\S]*?)(?=\n\n\*\*\d+º livello: |\n\n###|$)/gm,
    ),
  ]
    .map((m) => ({ livello: Number(m[1]), nome: m[2]!, testo: m[3]!.trim() }))
    .filter((x) => x.livello > da && x.livello <= a);

// --- L'armatura ---
/** `14 + mod DES (max 2)`: la classe armatura che ne viene. Una formula che non si capisce non si indovina. */
export function caCon(formula: string, destrezza: number): number | null {
  const m =
    /^(\d+)\s*(?:\+\s*(?:mod(?:ificatore)?\s*(?:di\s*)?)?des(?:trezza)?\b\.?\s*(?:\((?:max|massimo)\s*(\d+)\))?)?\s*(?:\+\s*(\d+))?$/i.exec(
      formula.trim(),
    );
  if (!m) return null;
  return (
    Number(m[1]) + (/des/i.test(formula) ? Math.min(destrezza, m[2] ? Number(m[2]) : Infinity) : 0) + Number(m[3] ?? 0)
  );
}
export const eArmatura = (v: Voce): boolean =>
  v.genere === "Equipaggiamento" && v.campi.genere === "protezione" && caCon(testo(v.gioco.ca), 0) !== null;
/** Quella di un personaggio, con quello che indossa. Senza armatura conta la classe. */
export function classeArmatura(regole: Regole, voci: Voce[], d: Dati): number | null {
  const des = modificatore(d.destrezza);
  if (des === undefined) return null;
  const nome = minuscolo(d.armatura),
    sua = nome ? voci.find((v) => eArmatura(v) && minuscolo(v.nome) === nome) : null;
  if (nome && !sua) return null;
  const altra = Object.entries(regole.creazione?.ca ?? {}).find(([k]) => minuscolo(d.classe).includes(k))?.[1],
    nuda = 10 + des + Math.max(0, (altra && modificatore(d[altra])) || 0);
  return (sua ? caCon(testo(sua.gioco.ca), des)! : nuda) + (d.scudo === true ? 2 : 0);
}

// --- Salire ---
export type Salita = {
  a: number;
  /** I PF che si aggiungono, senza la Costituzione che cresce. */
  pf: number;
  aumenti: Aumento[];
  sottoclasse: string;
};
/** I PF di un livello senza tirare: la metà del dado più uno, e la Costituzione. */
export const pfMedi = (dado: number, costituzione: unknown, in_piu = 0): number =>
  Math.max(1, dado / 2 + 1 + (modificatore(costituzione) ?? 0)) + in_piu;
export const dadoDi = (regole: Regole, classe: string, voce: Voce | null): number | null =>
  regole.giocante.dado_vita[minuscolo(classe)] ?? (Number(/^1?d(\d+)$/.exec(riga(voce, "Dado vita"))?.[1]) || null);

/**
 * I numeri dopo la salita. Un valore corretto a mano resta corretto: si aggiunge solo quello che cambia. Chi in un'abilità ha
 * maestria la tiene, perché si vede da quanto somma.
 */
export function sali(regole: Regole, voci: Voce[], prima: Dati, s: Salita): Dati {
  const c = regole.creazione,
    da = numero(prima.livello) ?? 1,
    bc = (l: number) => 2 + Math.floor((l - 1) / 4),
    piu = sommati(s.aumenti),
    massimo = s.a >= (regole.livelli?.dono ?? 99) ? 30 : (c?.massimo ?? 20),
    dopo: Dati = { ...prima },
    out: Dati = { livello: s.a };
  for (const [k, n] of Object.entries(piu)) {
    const ora = numero(prima[k]);
    if (ora !== undefined) out[k] = dopo[k] = Math.max(ora, Math.min(massimo, ora + n));
  }
  const salto = (k: string) => (modificatore(dopo[k]) ?? 0) - (modificatore(prima[k]) ?? 0),
    in_piu = bc(s.a) - bc(da);
  if (in_piu || numero(prima.bc) === undefined) out.bc = (numero(prima.bc) ?? bc(da)) + in_piu;
  if (numero(prima.pf_max) !== undefined) {
    const guadagno = s.pf + salto("costituzione") * s.a;
    out.pf_max = numero(prima.pf_max)! + guadagno;
    out.pf = (numero(prima.pf) ?? numero(prima.pf_max)!) + guadagno;
  }
  if (salto("destrezza") && numero(prima.iniziativa) !== undefined)
    out.iniziativa = numero(prima.iniziativa)! + salto("destrezza");
  const conto = classeArmatura(regole, voci, prima);
  // Una CA diversa dal conto è stata scritta per qualche motivo: un anello, uno stile. La differenza resta.
  if (conto !== null && numero(prima.ca) !== undefined) {
    const nuova = classeArmatura(regole, voci, dopo)!;
    if (nuova !== conto) out.ca = numero(prima.ca)! + nuova - conto;
  }
  const tutti = (campo: string, di: (nome: string) => string) => {
    const suoi = Object.entries(oggetto(prima[campo]));
    if (!suoi.length) return;
    out[campo] = Object.fromEntries(
      suoi.map(([nome, v]) => {
        const n = numero(v),
          k = di(nome.toLowerCase());
        if (n === undefined || !k) return [nome, v];
        const maestria = campo === "abilita" && n - (modificatore(prima[k]) ?? 0) >= bc(da) * 2 ? 2 : 1;
        return [nome, n + salto(k) + in_piu * maestria];
      }),
    );
  };
  if (in_piu || Object.keys(piu).length) {
    tutti("tiri_salvezza", (x) => (c?.caratteristiche.includes(x) ? x : ""));
    tutti("abilita", (x) => c?.abilita[x] ?? "");
  }
  if (s.sottoclasse) out.sottoclasse = s.sottoclasse;
  const magia = lancia(regole, voci, testo(prima.classe), s.a);
  if (magia) out.slot = slotScritti(magia);
  const sotto = minuscolo(s.sottoclasse || prima.sottoclasse),
    sua = sotto ? sottoclassi(voci, testo(prima.classe)).find((v) => minuscolo(v.nome) === sotto) : null,
    gia = lista(prima.preparati).map(testo),
    nuovi = magia
      ? dallaSottoclasse(sua ?? null, s.a).filter((x) => !gia.some((y) => minuscolo(y) === minuscolo(x)))
      : [];
  if (nuovi.length) out.preparati = [...gia, ...nuovi];
  out.tratti = conPrivilegi(voci, { ...prima, ...out }, s.a, [
    ...lista(prima.tratti),
    ...s.aumenti.flatMap((a) => (a.talento.trim() ? [{ nome: "Talento", testo: `${a.talento.trim()}.` }] : [])),
  ]);
  return out;
}
/** Il tratto coi nomi dei privilegi si rifà, della classe e della sottoclasse; gli altri restano al loro posto. */
export function conPrivilegi(voci: Voce[], d: Dati, livello: number, tratti: unknown[]): unknown[] {
  const classe = testo(d.classe),
    sotto = testo(d.sottoclasse),
    di = (nome: string, v: Voce | null) => {
      const suoi = privilegiFra(v, 0, livello).map((x) => x.nome);
      return suoi.length ? [{ nome: `Privilegi (${nome})`, testo: `${suoi.join(", ")}.` }] : [];
    },
    nuovi = [
      ...di(classe, classeDi(voci, classe)),
      ...di(sotto, sottoclassi(voci, classe).find((v) => minuscolo(v.nome) === minuscolo(sotto)) ?? null),
    ],
    nomi = new Set(nuovi.map((x) => x.nome)),
    altri = tratti.filter((x) => !nomi.has(testo(oggetto(x).nome))),
    dove = tratti.findIndex((x) => nomi.has(testo(oggetto(x).nome)));
  return dove < 0 ? [...altri, ...nuovi] : [...altri.slice(0, dove), ...nuovi, ...altri.slice(dove)];
}

/** Quello che in un personaggio nuovo dipende dal livello e da quello che indossa. `dati` viene da `componi`. */
export function completa(
  regole: Regole,
  voci: Voce[],
  dati: Dati,
  x: { sottoclasse: string; aumenti: Aumento[]; armatura: string; scudo: boolean },
): Dati {
  const livello = numero(dati.livello) ?? 1,
    out: Dati = { ...dati };
  if (x.sottoclasse) out.sottoclasse = x.sottoclasse;
  if (x.armatura) out.armatura = x.armatura;
  if (x.scudo) out.scudo = true;
  const ca = classeArmatura(regole, voci, out);
  if (ca !== null) out.ca = ca;
  const magia = lancia(regole, voci, testo(out.classe), livello);
  if (magia) out.slot = slotScritti(magia);
  const sua = sottoclassi(voci, testo(out.classe)).find((v) => minuscolo(v.nome) === minuscolo(x.sottoclasse)) ?? null,
    pronti = magia ? dallaSottoclasse(sua, livello) : [];
  if (pronti.length) out.preparati = pronti;
  const tratti = conPrivilegi(voci, out, livello, [
    ...lista(dati.tratti),
    ...x.aumenti.flatMap((a) => (a.talento.trim() ? [{ nome: "Talento", testo: `${a.talento.trim()}.` }] : [])),
  ]);
  if (tratti.length) out.tratti = tratti;
  return out;
}
