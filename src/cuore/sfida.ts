/** @file Difficoltà degli scontri e calcolo dei danni, secondo `regole` del modulo. */
import { tira } from "./dadi";
import { punti, type Regole } from "./regole";
import { numero, testo, type Dati } from "./valori";

/** Punti esperienza di un avversario, indicati o ricavati dal grado di sfida. */
export function valgono(regole: Regole, gioco: Dati): number | undefined {
  return punti(gioco.pe) ?? regole.sfida?.gradi[testo(gioco.gs)];
}
/** Quantità media, per le formule di dado. */
export function inMedia(quanti: string): number {
  if (/^\d+$/.test(quanti)) return Number(quanti);
  const minimo = tira(quanti, () => 0)?.totale ?? 1,
    massimo = tira(quanti, () => 0.999999)?.totale ?? 1;
  return (minimo + massimo) / 2;
}
type Sfida = { nome: string; punti: number; soglie: { nome: string; punti: number }[] };
/** Difficoltà: somma delle soglie dei personaggi e livello corrispondente. */
export function sfida(regole: Regole, livelli: number[], totale: number): Sfida | null {
  if (!regole.sfida || !livelli.length) return null;
  const { nomi, livelli: tabella, oltre } = regole.sfida,
    righe = livelli.map((l) => tabella[String(l)] ?? []);
  if (!nomi.length || righe.some((r) => r.length < nomi.length)) return null;
  const soglie = nomi.map((nome, i) => ({ nome, punti: righe.reduce((n, r) => n + r[i]!, 0) }));
  return {
    nome: soglie.find((s) => totale <= s.punti)?.nome ?? oltre,
    punti: totale,
    soglie,
  };
}

const piano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
type Colpo = { danni: number; perche: string; concentrazione: number };
/** Danni effettivi con resistenze, vulnerabilità e immunità, e CD di concentrazione. */
export function colpisci(regole: Regole, gioco: Dati, quanti: number, tipo: string): Colpo {
  const ha = (k: string) => tipo !== "" && piano(testo(gioco[k])).includes(piano(tipo));
  const { minimo, massimo } = regole.concentrazione;
  const perche = ha("immunita")
    ? "immunità"
    : [ha("resistenze") && "resistenza", ha("vulnerabilita") && "vulnerabilità"];
  let danni = Math.max(0, Math.floor(quanti));
  if (ha("immunita")) danni = 0;
  else {
    // La resistenza si applica prima della vulnerabilità.
    if (ha("resistenze")) danni = Math.floor(danni / 2);
    if (ha("vulnerabilita")) danni *= 2;
  }
  const cd = Math.max(minimo, Math.floor(danni / 2));
  return {
    danni,
    perche: typeof perche === "string" ? perche : perche.filter(Boolean).join(" e "),
    concentrazione: danni ? Math.min(massimo, cd) : 0,
  };
}
/**
 * CD per influenzare un personaggio: valore del gioco o caratteristica, se superiore, ed effetto dell'atteggiamento.
 */
export function influenza(
  regole: Regole,
  gioco: Dati,
  atteggiamento: string,
): { cd: number; nota: string; prove: string } | null {
  const r = regole.influenza;
  if (!r) return null;
  return {
    cd: Math.max(r.cd, numero(gioco[r.o_la_sua]) ?? 0),
    nota: r.atteggiamento[atteggiamento] ?? "",
    prove: r.prove,
  };
}
