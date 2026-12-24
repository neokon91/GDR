// SFIDA: quanto è duro uno scontro, e quanto fa davvero un colpo. I numeri li dà il modulo di gioco, sotto `regole`:
// cambiandoli lì cambia il gioco, non il codice. I turni, i punti ferita e le condizioni sono di Atlas.
import { tira } from "./dadi";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

/** `5.900` e `1/4` si leggono come si scrivono sui manuali. */
export function punti(v: unknown): number | undefined {
  const s = testo(v).trim();
  return /^\d{1,3}(\.\d{3})+$/.test(s) ? Number(s.replace(/\./g, "")) : numero(s);
}
/** I punti esperienza di un avversario: quelli scritti, o quelli del suo grado. */
export function valgono(regole: Dati, gioco: Dati): number | undefined {
  return punti(gioco.pe) ?? punti(oggetto(oggetto(regole.sfida).gradi)[testo(gioco.gs)]);
}
/** Quanti sono in media: coi dadi si sa solo dopo averli tirati. */
export function inMedia(quanti: string): number {
  if (/^\d+$/.test(quanti)) return Number(quanti);
  const minimo = tira(quanti, () => 0)?.totale ?? 1,
    massimo = tira(quanti, () => 0.999999)?.totale ?? 1;
  return (minimo + massimo) / 2;
}
export type Sfida = { nome: string; punti: number; soglie: { nome: string; punti: number }[] };
/** La difficoltà: le soglie di ogni giocante sommate, e il nome di quella in cui si sta. */
export function sfida(regole: Dati, livelli: number[], totale: number): Sfida | null {
  const { nomi, livelli: tabella, oltre } = oggetto(regole.sfida),
    detti = lista(nomi).map(testo);
  const righe = livelli.map((l) => lista(oggetto(tabella)[String(l)]).map((x) => punti(x) ?? 0));
  if (!detti.length || !righe.length || righe.some((r) => r.length < detti.length)) return null;
  const soglie = detti.map((nome, i) => ({ nome, punti: righe.reduce((n, r) => n + r[i]!, 0) }));
  return {
    nome: soglie.find((s) => totale <= s.punti)?.nome ?? (testo(oltre) || "oltre ogni soglia"),
    punti: totale,
    soglie,
  };
}

const piano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export type Colpo = { danni: number; perche: string; concentrazione: number };
/** Quanto toglie un colpo a chi ha resistenze, vulnerabilità o immunità, e la CD per non perdere la concentrazione. */
export function colpisci(regole: Dati, gioco: Dati, quanti: number, tipo: string): Colpo {
  const ha = (k: string) => tipo !== "" && piano(testo(gioco[k])).includes(piano(tipo));
  const { minimo, massimo } = oggetto(regole.concentrazione);
  const perche = ha("immunita")
    ? "immunità"
    : [ha("resistenze") && "resistenza", ha("vulnerabilita") && "vulnerabilità"];
  let danni = Math.max(0, Math.floor(quanti));
  if (ha("immunita")) danni = 0;
  else {
    // Prima la resistenza, poi la vulnerabilità.
    if (ha("resistenze")) danni = Math.floor(danni / 2);
    if (ha("vulnerabilita")) danni *= 2;
  }
  const cd = Math.max(numero(minimo) ?? 10, Math.floor(danni / 2));
  return {
    danni,
    perche: typeof perche === "string" ? perche : perche.filter(Boolean).join(" e "),
    concentrazione: danni ? Math.min(numero(massimo) ?? Infinity, cd) : 0,
  };
}
/** La CD per influenzare qualcuno: quella del gioco, o la sua caratteristica se è più alta. E se l'atteggiamento aiuta. */
export function influenza(
  regole: Dati,
  gioco: Dati,
  atteggiamento: string,
): { cd: number; nota: string; prove: string } | null {
  const r = oggetto(regole.influenza),
    cd = numero(r.cd);
  if (cd === undefined) return null;
  return {
    cd: Math.max(cd, numero(gioco[testo(r.o_la_sua)]) ?? 0),
    nota: testo(oggetto(r.atteggiamento)[atteggiamento]),
    prove: testo(r.prove),
  };
}
