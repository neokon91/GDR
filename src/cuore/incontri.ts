// INCONTRI: chi potrebbe esserci in un posto, e in quanti per essere duro quanto si vuole. Dove vive ogni mostro lo dice il
// modulo di gioco, sotto `regole.habitat`; le creature del mondo che stanno lì vengono prima.
import { piano } from "./catalogo";
import { lista, oggetto, testo, type Dati } from "./valori";

export type Candidato = {
  nome: string;
  pe: number;
  famiglia: string;
  /** È una creatura del mondo, di queste parti. */ suo?: boolean;
};
export type Proposta = { chi: { nome: string; quanti: number }[]; pe: number };

export const terreni = (regole: Dati): string[] => Object.keys(oggetto(regole.habitat));
/** Che terreno è un posto: quello scritto, o quello che si capisce dal suo genere. */
export function terrenoDi(regole: Dati, posti: Dati[]): string {
  const noti = terreni(regole),
    di = oggetto(regole.terreno_di);
  for (const fm of posti)
    for (const t of [testo(fm.terreno), testo(di[testo(fm.genere)])]) if (t && noti.includes(t)) return t;
  return "";
}
export function vive(regole: Dati, terreno: string, nome: string): boolean {
  const n = piano(nome);
  // «lupo» è ogni lupo, ma «orso» non è un orsogufo.
  return lista(oggetto(regole.habitat)[terreno]).some((x) => {
    const p = piano(testo(x));
    return n === p || n.startsWith(`${p} `);
  });
}

/** Qualche scontro diverso fra `min` e `max` punti: un branco, o uno più forte coi suoi. */
export function componi(
  tra: Candidato[],
  min: number,
  max: number,
  giocanti: number,
  quante = 4,
  caso: () => number = Math.random,
): Proposta[] {
  const adatti = tra.filter((x) => x.pe > 0 && x.pe <= max),
    tetto = Math.max(4, Math.min(10, giocanti * 2));
  const uno = <T>(l: T[]): T | undefined => l[Math.floor(caso() * l.length)];
  const viste = new Set<string>(),
    primi = new Map<string, number>(),
    out: Proposta[] = [];
  const suoi = adatti.filter((x) => x.suo);
  for (let i = 0; i < 400 && out.length < quante; i++) {
    // La prima che si trova, se si può, è gente del posto.
    const capo = uno(suoi.length && !out.length && i < 60 ? suoi : adatti);
    if (!capo) break;
    // Ognuno guida al massimo una proposta, finché ce n'è di diversi.
    if ((primi.get(capo.nome) ?? 0) > (i < 250 ? 0 : 1)) continue;
    const chi: Proposta["chi"] = [];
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
    // Uno contro tutti è uno scontro che il gruppo vince a turni: ogni tanto va bene, non sempre.
    if (solo && i < 250 && (!capo.suo || out.length) && caso() < 0.7) continue;
    viste.add(chiave);
    primi.set(capo.nome, (primi.get(capo.nome) ?? 0) + 1);
    out.push({ chi, pe });
  }
  return out;
}
