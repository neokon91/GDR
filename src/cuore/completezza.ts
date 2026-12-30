// COMPLETEZZA: che cosa ha già una nota, e che cosa le manca. Conta solo quello che la sua scheda chiede: un campo che si
// va a cercare è una ricchezza, non una mancanza.
import { cheCose, diBase, leggibile, riguarda, type Campo, type Tipo } from "./modello";
import { numero, pieno, testo, type Dati } from "./valori";

/** `campo` c'è quando la tappa si compie scrivendo un campo. */
export type Tappa = { id: string; nome: string; fatta: boolean; campo: Campo | null };
/** Quello che non è un campo ha un nome che nessun campo può avere: una leggenda ha un campo `testo` suo. */
export const TESTO = "@testo",
  LEGAMI = "@legami";
/** Il profilo dice qualcosa da due valori in su. */
const PROFILO = 2;

/** I campi che contano: le domande della voce, e quelli che la scheda tiene in vista anche vuoti. Un sì o un no vuoto è già un no. */
export function campiChiave(tipo: Tipo, fm: Dati): Campo[] {
  const che = cheCose(tipo.campi, fm),
    chieste = (tipo.voce?.domande ?? []).map((d) => d.campo),
    posto = (c: Campo) => (chieste.includes(c.chiave) ? chieste.indexOf(c.chiave) : chieste.length);
  return tipo.campi
    .filter((c) => c.chiave !== "genere" && c.tipo !== "si_no" && !c.asse && !c.pannello && riguarda(c, che))
    .filter((c) => chieste.includes(c.chiave) || diBase(c, che))
    .sort((a, b) => posto(a) - posto(b));
}

export function tappe(tipo: Tipo, fm: Dati, nota: { legami: number; lettere: number }): Tappa[] {
  const che = cheCose(tipo.campi, fm),
    genere = tipo.campi.find((c) => c.chiave === "genere"),
    assi = tipo.campi.filter((c) => c.asse && riguarda(c, che));
  return [
    ...(genere ? [{ id: "genere", nome: genere.etichetta, fatta: !!testo(fm.genere), campo: genere }] : []),
    ...campiChiave(tipo, fm).map((c) => ({
      id: c.chiave,
      nome: c.etichetta,
      fatta: !!leggibile(c, fm[c.chiave]) || pieno(fm[c.chiave]),
      campo: c,
    })),
    ...(tipo.voce ? [{ id: TESTO, nome: "Testo della nota", fatta: nota.lettere > 0, campo: null }] : []),
    { id: LEGAMI, nome: "Collegamenti", fatta: nota.legami > 0, campo: null },
    ...(assi.length >= PROFILO
      ? [
          {
            id: "@profilo",
            nome: "Profilo",
            fatta: assi.filter((c) => numero(fm[c.chiave]) !== undefined).length >= PROFILO,
            campo: null,
          },
        ]
      : []),
  ];
}
export const quanto = (tt: Tappa[]): number =>
  tt.length ? Math.round((100 * tt.filter((t) => t.fatta).length) / tt.length) : 100;

/** Il primo testo di una nota, fra la scheda e i legami: dove lo scriverebbe chi la apre. */
export function conTesto(nota: string, scritto: string): string {
  const m = /^```gdr-scheda\n[\s\S]*?^```[ \t]*\n?/m.exec(nota),
    inizio = m ? m.index + m[0].length : nota.length;
  return `${nota.slice(0, inizio).trimEnd()}\n\n${scritto.trim()}\n\n${nota.slice(inizio).trimStart()}`;
}
