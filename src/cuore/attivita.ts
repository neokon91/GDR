// ATTIVITÀ: che cosa si tira quando si lancia un incantesimo, e le risorse che si spendono e tornano riposando. Come in
// Foundry, quello che una cosa fa sta con la cosa; quello che se n'è già speso sta con chi la usa.
import type { Voce } from "./catalogo";
import { modificatore } from "./giocante";
import { classeDi, livelloDi } from "./progressione";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Lancio = {
  come: "attacco" | "salvezza" | "cura" | "";
  /** La caratteristica del tiro salvezza. */
  contro: string;
  /** Chi riesce subisce la metà. */
  meta: boolean;
  danni: [dadi: string, tipo: string][];
  /** Si aggiunge il modificatore da incantatore. */
  mod: boolean;
  /** Quanti attacchi. */
  volte: number;
  /** Gli attacchi in più: uno per ogni livello di slot, o al 5º, all'11º e al 17º. */
  raggi: "slot" | "livello" | "";
  /** Quanto si aggiunge per ogni livello di slot in più. */
  piu: string;
  /** Un trucchetto che cresce al 5º, all'11º e al 17º. */
  cresce: boolean;
};
const NIENTE: Lancio = {
  come: "",
  contro: "",
  meta: false,
  danni: [],
  mod: false,
  volte: 1,
  raggi: "",
  piu: "",
  cresce: false,
};
const SEI = "forza|destrezza|costituzione|intelligenza|saggezza|carisma";

/** Dai dati del catalogo; per un incantesimo scritto da chi gioca, da quello che dice il testo. */
export function lancioDi(v: Voce): Lancio {
  const l = oggetto(v.gioco.lancio);
  if (Object.keys(l).length)
    return {
      come: testo(l.come) as Lancio["come"],
      contro: testo(l.contro).toLowerCase(),
      meta: l.meta === true,
      danni: lista(l.danni)
        .map(oggetto)
        .map((x) => [testo(x.dadi), testo(x.tipo)]),
      mod: l.mod === true,
      volte: numero(l.volte) ?? 1,
      raggi: testo(l.raggi) as Lancio["raggi"],
      piu: testo(l.piu),
      cresce: l.cresce === true,
    };
  const t = v.testo,
    ts = new RegExp(`tiro salvezza su (${SEI})`, "i").exec(t)?.[1],
    attacco = /attacco[^.]{0,25} (?:con|di) incantesimo/i.test(t),
    cura = /recupera[^.]{0,60}?(\d+d\d+)/i.exec(t),
    danno = /(\d+d\d+(?:\s*\+\s*\d+)?) danni (?!(?:da |di )?(?:del|un|per|al?|ai)\b)(?:da |di )?([a-zà-ù]+)/i.exec(t);
  if (!ts && !attacco && !cura) return NIENTE;
  return {
    ...NIENTE,
    come: ts ? "salvezza" : attacco ? "attacco" : "cura",
    contro: ts?.toLowerCase() ?? "",
    meta: !!ts && /met[àa]/i.test(t),
    danni: danno ? [[danno[1]!.replace(/\s/g, ""), danno[2]!]] : cura && !ts && !attacco ? [[cura[1]!, ""]] : [],
    mod: !!cura && !danno && /modificatore/i.test(t),
    piu: /aumenta(?:no)? di (\d+d\d+|\d+) per ogni/i.exec(t)?.[1] ?? "",
    cresce: livelloDi(v) === 0 && /aumentano di \d+d\d+/i.test(t),
  };
}
const piuDadi = (a: string, b: string, n: number): string => {
  if (!n || !b) return a;
  const x = /^(\d+)d(\d+)(\+\d+)?$/.exec(a),
    y = /^(\d+)d(\d+)$/.exec(b);
  if (x && y && x[2] === y[2]) return `${Number(x[1]) + Number(y[1]) * n}d${x[2]}${x[3] ?? ""}`;
  if (y) return `${a}+${Number(y[1]) * n}d${y[2]}`;
  return /^\d+$/.test(a) ? String(Number(a) + Number(b) * n) : `${a}+${Number(b) * n}`;
};
/** Un trucchetto migliora a questi livelli di chi lo lancia. */
const gradino = (pg: number) => 1 + [5, 11, 17].filter((x) => pg >= x).length;
export const attacchiDi = (l: Lancio, livello: number, slot: number, pg: number): number =>
  l.volte + (l.raggi === "slot" ? Math.max(0, slot - livello) : l.raggi === "livello" ? gradino(pg) - 1 : 0);
/** I dadi con lo slot scelto, o col livello di chi lancia se è un trucchetto. */
export function dadiDi(l: Lancio, livello: number, slot: number, pg: number, mod: number): [string, string][] {
  const volte = l.cresce ? gradino(pg) : 1,
    faccia = (x: string) => /d\d+/.exec(x)?.[0];
  return l.danni.map(([d, tipo], i): [string, string] => {
    // Crescono i dadi della stessa misura: «i danni contundenti aumentano di 1d10», quelli da freddo no.
    const suo = l.danni.length === 1 || faccia(d) === faccia(l.piu);
    let f = suo ? piuDadi(d, l.piu, Math.max(0, slot - livello)) : d;
    if (volte > 1) f = f.replace(/^(\d+)d/, (_, n: string) => `${Number(n) * volte}d`);
    if (l.mod && mod && !i) f += mod < 0 ? String(mod) : `+${mod}`;
    return [f, tipo];
  });
}

// --- Risorse ---
/** `breve`: quante ne tornano con un riposo breve. */
export type Risorsa = { nome: string; quante: number; usate: number; breve: number; sua: boolean; dado: string };
export function risorseDi(voci: Voce[], d: Dati): Risorsa[] {
  const livello = Math.max(1, Math.min(20, numero(d.livello) ?? 1)),
    usate = oggetto(d.risorse_usate),
    classe = classeDi(voci, testo(d.classe));
  const una = (nome: string, quante: number, breve: number, sua: boolean, dado = ""): Risorsa[] =>
    quante > 0
      ? [{ nome, quante, usate: Math.max(0, Math.min(quante, numero(usate[nome]) ?? 0)), breve, sua, dado }]
      : [];
  return [
    ...lista(oggetto(classe?.gioco.progressione).risorse)
      .map(oggetto)
      .flatMap((r) => {
        const quante = Array.isArray(r.quante)
            ? (numero(r.quante[livello - 1]) ?? 0)
            : Math.max(1, modificatore(d[testo(r.quante)]) ?? 1),
          breve = livello < (numero(r.breve_dal) ?? 1) ? 0 : r.breve === "tutte" ? quante : (numero(r.breve) ?? 0);
        return una(testo(r.nome), quante, breve, false, testo(lista(r.dado)[livello - 1]));
      }),
    ...Object.entries(oggetto(d.risorse)).flatMap(([nome, n]) => una(nome, numero(n) ?? 0, 0, true)),
  ];
}
/** Quello che resta speso dopo un riposo; `null` se non resta niente. */
export function dopoRiposo(rr: Risorsa[], breve: boolean): Record<string, number> | null {
  const out = Object.fromEntries(
    rr.flatMap((r) => {
      const n = breve ? Math.max(0, r.usate - r.breve) : 0;
      return n ? [[r.nome, n]] : [];
    }),
  );
  return Object.keys(out).length ? out : null;
}
/** `Fortuna 3`: una risorsa in più, scritta a mano. */
export function leggiRisorsa(t: string): [string, number] | null {
  const m = /^(.+?)\s+(\d{1,2})$/.exec(t.trim());
  return m && Number(m[2]) > 0 ? [m[1]!.replace(/[,:]$/, "").trim(), Number(m[2])] : null;
}
