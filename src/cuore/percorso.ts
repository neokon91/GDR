/**
 * @file Percorso di un personaggio giocante: variazioni registrate per sessione nel campo `storico`, nella forma
 * «[[Sessione 5]]: livello 3 → 4».
 */
import { destinazione, motivo } from "./modello";
import { lista, numero, testo, type Dati } from "./valori";

export type Cambio =
  | { che: "livello"; da: number; a: number }
  | { che: "stato"; da: string; a: string }
  | { che: "oggetto"; link: string; quanti: number }
  /** `nome`: etichetta della relazione, per esempio «Fa parte di». */
  | { che: "legame"; nome: string; link: string; finito: boolean };

const INTEGRO = "vivo";
const solo = (link: string) => `[[${destinazione(link)}]]`;
/** Quantità nel dettaglio di una relazione: «×3». */
const quanti = (link: string): number => Number(/×\s*(\d+)/.exec(motivo(link))?.[1] ?? 1);
const conta = (v: unknown): Map<string, number> => new Map(lista(v).map((x) => [solo(testo(x)), quanti(testo(x))]));

/** Differenze tra due versioni della nota. `livello` restituisce la posizione del valore nel gioco. */
export function cambi(
  prima: Dati,
  dopo: Dati,
  livello: (fm: Dati) => unknown,
  legami: { id: string; nome: string }[],
): Cambio[] {
  const out: Cambio[] = [],
    [da, a] = [numero(livello(prima)), numero(livello(dopo))];
  // Il primo livello indicato è quello iniziale e non costituisce una variazione.
  if (da !== undefined && a !== undefined && a > 0 && da !== a) out.push({ che: "livello", da, a });
  const [era, ora] = [testo(prima.stato) || INTEGRO, testo(dopo.stato) || INTEGRO];
  if (era !== ora) out.push({ che: "stato", da: era, a: ora });
  const [aveva, ha] = [conta(prima.possiede), conta(dopo.possiede)];
  for (const link of new Set([...aveva.keys(), ...ha.keys()])) {
    const n = (ha.get(link) ?? 0) - (aveva.get(link) ?? 0);
    if (n) out.push({ che: "oggetto", link, quanti: n });
  }
  for (const { id, nome } of legami) {
    const vivi = (fm: Dati) =>
        new Set(
          lista(fm[id])
            .map(testo)
            .filter((x) => x && !/^ex\b/i.test(motivo(x)))
            .map(solo),
        ),
      [c, d] = [vivi(prima), vivi(dopo)];
    for (const link of d) if (!c.has(link)) out.push({ che: "legame", nome, link, finito: false });
    for (const link of c) if (!d.has(link)) out.push({ che: "legame", nome, link, finito: true });
  }
  return out;
}

const minuscola = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function dici(c: Cambio): string {
  if (c.che === "livello") return `livello ${c.da} → ${c.a}`;
  if (c.che === "stato") return `stato ${c.da} → ${c.a}`;
  if (c.che === "oggetto") {
    const n = Math.abs(c.quanti);
    return `${c.quanti > 0 ? "ottiene" : "cede"} ${c.link}${n > 1 ? ` ×${n}` : ""}`;
  }
  return `${c.finito ? "non più: " : ""}${minuscola(c.nome)} ${c.link}`;
}
const OGGETTO = /^(ottiene|cede) (\[\[[^\]]+\]\])(?: ×(\d+))?$/,
  LEGAME = /^(non più: )?(.+?) (\[\[[^\]]+\]\])$/;
/** Le righe generate sono riconoscibili; quelle manuali restano invariate. */
export function capisci(t: string): Cambio | null {
  const l = /^livello (\d+) → (\d+)$/.exec(t);
  if (l) return { che: "livello", da: Number(l[1]), a: Number(l[2]) };
  const s = /^stato (.+) → (.+)$/.exec(t);
  if (s) return { che: "stato", da: s[1]!, a: s[2]! };
  const o = OGGETTO.exec(t);
  if (o) return { che: "oggetto", link: o[2]!, quanti: (o[1] === "cede" ? -1 : 1) * Number(o[3] ?? 1) };
  return null;
}

/** Più variazioni dello stesso elemento nella stessa sessione sono unite; se si annullano, la riga è rimossa. */
function unisci(vecchio: string, c: Cambio): string | null | undefined {
  const v = capisci(vecchio);
  if (c.che === "legame") {
    const m = LEGAME.exec(vecchio);
    if (v || !m || m[2] !== minuscola(c.nome) || m[3] !== c.link) return undefined;
    return !!m[1] === c.finito ? vecchio : null;
  }
  if (!v || v.che !== c.che) return undefined;
  if (v.che === "oggetto" && c.che === "oggetto") {
    if (v.link !== c.link) return undefined;
    const n = v.quanti + c.quanti;
    return n ? dici({ ...c, quanti: n }) : null;
  }
  if (v.che === "livello" && c.che === "livello") return v.da === c.a ? null : dici({ ...c, da: v.da });
  if (v.che === "stato" && c.che === "stato") return v.da === c.a ? null : dici({ ...c, da: v.da });
  return undefined;
}

export type Riga = { sessione: string; testo: string };
/** Separa il collegamento alla sessione dal resto della riga. */
export function leggi(riga: string): Riga {
  const m = /^(\[\[[^\]]+\]\]):\s*(.*)$/.exec(riga);
  return m ? { sessione: m[1]!, testo: m[2]! } : { sessione: "", testo: riga };
}

/** Aggiunge le variazioni alla sessione indicata. */
export function registra(storico: unknown, sessione: string, nuovi: Cambio[]): string[] {
  const righe = lista(storico).map(testo).filter(Boolean);
  for (const c of nuovi) {
    let fatto = false;
    for (let i = righe.length - 1; i >= 0 && !fatto; i--) {
      const r = leggi(righe[i]!);
      if (r.sessione !== sessione) continue;
      const u = unisci(r.testo, c);
      if (u === undefined) continue;
      fatto = true;
      if (u === null) righe.splice(i, 1);
      else righe[i] = `${sessione}: ${u}`;
    }
    if (!fatto) righe.push(`${sessione}: ${dici(c)}`);
  }
  return righe;
}

/** Livello iniziale e finale ricavati dalle righe. */
export function crescita(righe: string[]): { da: number; a: number } | null {
  const ll = righe.flatMap((r) => {
    const c = capisci(leggi(r).testo);
    return c?.che === "livello" ? [c] : [];
  });
  return ll.length ? { da: ll[0]!.da, a: ll.at(-1)!.a } : null;
}
