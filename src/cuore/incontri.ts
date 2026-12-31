/**
 * @file Composizione degli incontri per luogo e difficoltà, secondo `regole.habitat` del modulo. Le creature del mondo
 * hanno la precedenza sul catalogo.
 */
import { piano } from "./catalogo";
import type { Regole } from "./regole";
import { testo, type Dati } from "./valori";

export type Candidato = {
  nome: string;
  pe: number;
  famiglia: string;
  /** Creatura del mondo presente nella zona. */ suo?: boolean;
};
export type Schieramento = { chi: { nome: string; quanti: number }[]; pe: number };

export const terreni = (regole: Regole): string[] => Object.keys(regole.habitat);
/** Terreno di un luogo, esplicito o ricavato dal genere. */
export function terrenoDi(regole: Regole, posti: Dati[]): string {
  const noti = terreni(regole);
  for (const fm of posti)
    for (const t of [testo(fm.terreno), regole.terreno_di[testo(fm.genere)]]) if (t && noti.includes(t)) return t;
  return "";
}
export function vive(regole: Regole, terreno: string, nome: string): boolean {
  const n = piano(nome);
  // Corrispondenza per parola intera: «orso» non include «orsogufo».
  return !!regole.habitat[terreno]?.some((x) => {
    const p = piano(x);
    return n === p || n.startsWith(`${p} `);
  });
}

/** Genera scontri distinti tra `min` e `max` punti: gruppi omogenei o un avversario forte con sostegno. */
export function componi(
  tra: Candidato[],
  min: number,
  max: number,
  giocanti: number,
  quante = 4,
  caso: () => number = Math.random,
): Schieramento[] {
  const adatti = tra.filter((x) => x.pe > 0 && x.pe <= max),
    tetto = Math.max(4, Math.min(10, giocanti * 2));
  const uno = <T>(l: T[]): T | undefined => l[Math.floor(caso() * l.length)];
  const viste = new Set<string>(),
    primi = new Map<string, number>(),
    out: Schieramento[] = [];
  const suoi = adatti.filter((x) => x.suo);
  for (let i = 0; i < 400 && out.length < quante; i++) {
    // La prima proposta usa, se possibile, una creatura del luogo.
    const capo = uno(suoi.length && !out.length && i < 60 ? suoi : adatti);
    if (!capo) break;
    // Ogni creatura guida al massimo una proposta, finché ci sono alternative.
    if ((primi.get(capo.nome) ?? 0) > (i < 250 ? 0 : 1)) continue;
    const chi: Schieramento["chi"] = [];
    const seguito =
      caso() < 0.5 &&
      uno(adatti.filter((x) => x.famiglia === capo.famiglia && x.pe < capo.pe && x.pe * 2 <= max - capo.pe));
    if (seguito) {
      const n = Math.min(tetto - 1, Math.floor((max - capo.pe) / seguito.pe));
      chi.push({ nome: capo.nome, quanti: 1 }, { nome: seguito.nome, quanti: n });
    } else chi.push({ nome: capo.nome, quanti: Math.min(tetto, Math.floor(max / capo.pe)) });
    const pe = chi.reduce((n, x) => n + x.quanti * tra.find((y) => y.nome === x.nome)!.pe, 0),
      solo = chi.length === 1 && chi[0]!.quanti === 1,
      chiave = chi.map((x) => x.nome).join("+");
    if (pe < min || viste.has(chiave)) continue;
    // Limita gli scontri contro un singolo avversario, sbilanciati nell'economia delle azioni.
    if (solo && i < 250 && (!capo.suo || out.length) && caso() < 0.7) continue;
    viste.add(chiave);
    primi.set(capo.nome, (primi.get(capo.nome) ?? 0) + 1);
    out.push({ chi, pe });
  }
  return out;
}
