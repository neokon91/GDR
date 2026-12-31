/**
 * @file Composizione di uno scontro. Turni, punti ferita e condizioni sono gestiti da Atlas VTT; in sua assenza sono
 * conservati in `pf` e `turni`.
 */
import { conta } from "./bottino";
import { tira } from "./dadi";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

/** `quanti`: numero o formula di dado (`2d4`). */
export type Combattente = {
  nome: string;
  quanti: string;
  nota: string;
  voce: string;
  i: number;
  pf: (number | undefined)[];
};

const QUANTI = /^(.*?)\s*[x×*]\s*(\d{1,2}|\d{0,2}d\d{1,3}(?:\s*[+-]\s*\d{1,2})?)$/i;

export function combattenti(d: Dati): Combattente[] {
  return lista(d.combattenti).map((x, i) => {
    const c = oggetto(x);
    return {
      nome: testo(c.nome) || "Senza nome",
      quanti: testo(c.quanti) || "1",
      nota: testo(c.nota),
      voce: testo(c.voce),
      i,
      pf: lista(c.pf).map(numero),
    };
  });
}

/** L'articolo indeterminativo indica la quantità; quello determinativo può appartenere al nome. */
const UNO = /^(?:un['’]\s*|un[oa]?\s+)(?=\p{L})/iu;
/** Formato: «2d4 goblin». */
const DADI_DAVANTI = /^(\d{0,2}d\d{1,3}(?:\s*[+-]\s*\d{1,2})?)\s+(?=\p{L})/iu;
/** Quantità e nome: «Goblin x3», «3 goblin», «tre goblin», «Goblin x2d4», «2d4 goblin». */
export function leggiQuanti(scritto: string): { nome: string; quanti: string } {
  const m = QUANTI.exec(scritto.trim());
  if (!m) {
    const t = scritto.trim(),
      d = DADI_DAVANTI.exec(t);
    if (d) return { nome: t.slice(d[0].length), quanti: d[1]!.replace(/\s+/g, "").toLowerCase() };
    const { nome, quanti } = conta(t);
    return quanti > 0 ? { nome: nome.replace(UNO, ""), quanti: String(quanti) } : { nome: t, quanti: "1" };
  }
  const quanti = m[2]!.replace(/\s+/g, "").toLowerCase();
  return { nome: m[1]!.trim(), quanti: /^0+$/.test(quanti) ? "1" : quanti };
}

/** Aggiorna i punti ferita: «12» imposta il valore, «-7» e «+5» applicano danni e cure. */
export function nuoviPf(scritto: string, adesso?: number, max?: number): number | undefined {
  const t = scritto.trim().replace("−", "-"),
    n = numero(t);
  if (n === undefined) return undefined;
  const poi = /^[+-]/.test(t) ? (adesso ?? max ?? 0) + n : n;
  return Math.max(0, max === undefined ? poi : Math.min(poi, max));
}

/** Turni senza Atlas: `turni: { round, ora, ordine: [{ nome, tiro }] }`. I gruppi omogenei hanno un solo tiro. */
export type Turni = { round: number; ora: string; ordine: { nome: string; tiro: number | undefined }[] };
/** Ordine dei partecipanti per iniziativa. Quelli aggiunti a scontro avviato sono in fondo fino al tiro. */
export function leggiTurni(d: Dati, presenti: string[]): Turni | null {
  const t = oggetto(d.turni);
  if (numero(t.round) === undefined) return null;
  const tiri = new Map(lista(t.ordine).map((x) => [testo(oggetto(x).nome), numero(oggetto(x).tiro)])),
    primi = [...tiri.keys()];
  const posto = (n: string) => (primi.includes(n) ? primi.indexOf(n) : primi.length);
  const ordine = [...new Set(presenti)]
    .map((nome) => ({ nome, tiro: tiri.get(nome) }))
    .sort((a, b) => (b.tiro ?? -Infinity) - (a.tiro ?? -Infinity) || posto(a.nome) - posto(b.nome));
  return { round: Math.max(1, numero(t.round)!), ora: testo(t.ora), ordine };
}
/**
 * Turno successivo o precedente. I partecipanti fuori combattimento sono saltati; al termine del giro inizia un nuovo
 * round.
 */
export function giraTurno(t: Turni, di: 1 | -1, fuori: (nome: string) => boolean = () => false): Turni {
  const chi = t.ordine.map((x) => x.nome).filter((n) => n === t.ora || !fuori(n)),
    i = chi.indexOf(t.ora);
  if (!chi.length) return t;
  if (i < 0) return { ...t, ora: chi[0]! };
  const poi = i + di;
  if (poi < 0) return t.round > 1 ? { ...t, round: t.round - 1, ora: chi.at(-1)! } : t;
  return poi < chi.length ? { ...t, ora: chi[poi]! } : { ...t, round: t.round + 1, ora: chi[0]! };
}

/** Modifica la quantità di uno, con minimo uno. Le formule di dado restano invariate. */
export function cambiaQuanti(quanti: string, di: 1 | -1): string {
  return /^\d+$/.test(quanti) ? String(Math.min(99, Math.max(1, Number(quanti) + di))) : quanti;
}

/** Determina la quantità effettiva, tirando i dadi. */
export const contaQuanti = (quanti: string, caso?: () => number): number =>
  Math.min(99, Math.max(1, /^\d+$/.test(quanti) ? Number(quanti) : (tira(quanti, caso)?.totale ?? 1)));

/** Token della libreria nel formato degli incontri di Atlas. */
export type TokenAtlas = {
  id: string;
  name: string;
  imagePath: string;
  statblockPath?: string;
  playerCharacter?: true;
};
/** Incontro di Atlas con un token per ogni partecipante, disposti a griglia. */
export function incontro(id: string, name: string, chi: { token: TokenAtlas; quanti: number }[]) {
  const pedine = chi.flatMap(({ token, quanti }) => Array.from({ length: quanti }, () => token));
  const lato = Math.max(1, Math.ceil(Math.sqrt(pedine.length)));
  return {
    id,
    name,
    formation: { gridType: "square", pitch: 70 },
    tokens: pedine.map(({ id, name, imagePath, statblockPath }, i) => {
      const x = i % lato,
        y = Math.floor(i / lato);
      return { id, name, imagePath, cell: { q: x, r: y }, offset: { x, y }, ...(statblockPath && { statblockPath }) };
    }),
  };
}
