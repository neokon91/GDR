// SCENA: che cosa dice una mappa di Atlas di chi ci sta sopra. Il file si legge e basta: a scriverlo è Atlas.
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Pedina = {
  nome: string;
  /** La nota del suo statblock. Vuoto, è una pedina senza numeri. */
  path: string;
  pf: number | null;
  max: number | null;
  caduta: boolean;
};

export function leggiScena(json: string): Pedina[] {
  let stato;
  try {
    stato = oggetto(oggetto(JSON.parse(json)).state);
  } catch {
    return [];
  }
  const voci = oggetto(stato.initiative).entries,
    sconfitti = new Set(
      (Array.isArray(voci) ? voci : [])
        .map(oggetto)
        .filter((e) => e.isDefeated === true)
        .map((e) => e.tokenId),
    );
  return Object.entries(oggetto(oggetto(stato.objects).tokens)).flatMap(([id, x]) => {
    const t = oggetto(x),
      hp = oggetto(t.hp),
      pf = numero(hp.current) ?? null;
    if (t.kind !== "character") return [];
    return [
      {
        nome: testo(t.name),
        path: testo(t.statblockPath),
        pf,
        max: numero(hp.max) ?? null,
        caduta: sconfitti.has(id) || pf === 0,
      },
    ];
  });
}

/** «Bandito: 2 a terra su 3», una riga per chi ha lo stesso nome. */
export function conta(pedine: Pedina[]): { nome: string; quanti: number; caduti: number; ferito: string }[] {
  const out = new Map<string, { nome: string; quanti: number; caduti: number; ferito: string }>();
  for (const p of pedine) {
    const x = out.get(p.nome) ?? { nome: p.nome, quanti: 0, caduti: 0, ferito: "" };
    x.quanti++;
    if (p.caduta) x.caduti++;
    else if (p.pf !== null && p.max !== null && p.pf < p.max) x.ferito = `${p.pf} PF su ${p.max}`;
    out.set(p.nome, x);
  }
  return [...out.values()];
}

/**
 * La raccolta di Atlas con le impostazioni di un gioco. `null` se non c'è niente da fare: ha già un sistema o condizioni
 * sue, o è scritta in un modo che non conosciamo.
 */
export function conGioco(raccolta: string, impostazioni: Dati): string | null {
  let d: Dati;
  try {
    d = oggetto(JSON.parse(raccolta));
  } catch {
    return null;
  }
  const sue = oggetto(d.settings);
  if (d.format !== 1 || !Object.keys(impostazioni).length || sue.systemPresetId || lista(sue.conditions).length)
    return null;
  return JSON.stringify({ ...d, settings: { ...sue, ...impostazioni } }, null, 2);
}
