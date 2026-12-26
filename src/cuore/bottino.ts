// BOTTINO: quello che si è trovato, scritto come si parla («200 mo, una spada d'argento»), un pezzo per volta.
import { conMigliaia, moneta, type Somma } from "./cassa";
import { destinazione } from "./modello";
import { testo } from "./valori";

export type Pezzo = {
  nome: string;
  /** «2 pozioni»: quante sono. */
  quanti: number;
  /** Se sono monete, quante e quali: si dividono, non diventano un oggetto. */
  monete?: Somma;
};

const MONETE = /^(?:circa\s+)?(\d[\d.]*)\s+(m[oaerp]|monet[ae](?:\s+(?:d['’]\s*|di\s+)\p{L}+)?)$/iu;
/** «300 PE», «150 PE a testa»: esperienza, non un oggetto. */
const ESPERIENZA = /(\d[\d.]*)\s*(?:pe|px|punti\s+esperienza)(?![\p{L}\d])(\s+(?:a\s+testa|ciascuno|per\s+uno))?/iu;
export function esperienza(t: string): { quanti: number; aTesta: boolean } | null {
  const m = ESPERIENZA.exec(t),
    quanti = m ? Number(m[1]!.replaceAll(".", "")) : 0;
  return quanti > 0 ? { quanti, aTesta: !!m![2] } : null;
}
/** «100 mo e gioielli»: quello che viene dopo le monete è sempre un'altra cosa. */
const NUMERI = ["due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci"];
const QUANTI = new RegExp(`^(\\d{1,3}|${NUMERI.join("|")})\\s+(?=\\p{L})`, "iu");
const DOPO_LE_MONETE = /(\d\s+(?:m[oaerp]|monet[ae](?:\s+(?:d['’]\s*|di\s+)\p{L}+)?))\s+e(?=\s)/giu;
const ARTICOLO = /^(?:un['’]\s*|un[oa]?\s+|il\s+|l['’]\s*|l[oae]\s+|i\s+|gli\s+)/iu;

export const togliArticolo = (t: string): string => t.replace(ARTICOLO, "").trim();
/** «due pozioni», «2 pozioni»: quante, e di che cosa. */
export function conta(t: string): { quanti: number; nome: string } {
  const n = QUANTI.exec(t);
  return n
    ? { quanti: Number(n[1]) || NUMERI.indexOf(n[1]!.toLowerCase()) + 2, nome: t.slice(n[0].length) }
    : { quanti: 1, nome: t };
}

export function pezziDiBottino(t: string): Pezzo[] {
  const cose = new Map<string, Pezzo>(),
    monete = new Map<string, number>();
  // Le virgole dentro un link sono del suo nome. «Corda e rampino» resta un pezzo solo, «una spada e un elmo» no.
  for (const x of t
    .replace(new RegExp(ESPERIENZA, "giu"), ",")
    .replace(DOPO_LE_MONETE, "$1,")
    .split(/[,;\n](?![^[]*\]\])|\.(?=\s|$)|\s+e\s+(?=\d|un[oa]?\s|(?:un|l)['’]|(?:il|lo|la|i|gli|le)\s|\[\[)/iu)) {
    const scritto = x.trim().replace(/^e\s+/i, "");
    const link = /^[^[]*(\[\[[^\]]+\]\])/.exec(scritto)?.[1];
    const nome = link ? destinazione(link).split("/").pop()! : togliArticolo(scritto);
    if (!nome) continue;
    const m = MONETE.exec(nome);
    if (m) {
      // Venti monete in due tasche sono quaranta.
      const che = moneta(m[2]!);
      monete.set(che, (monete.get(che) ?? 0) + Number(m[1]!.replaceAll(".", "")));
      continue;
    }
    const { nome: cosa, quanti } = link ? { nome, quanti: 1 } : conta(nome);
    if (!cose.has(cosa.toLowerCase()))
      cose.set(cosa.toLowerCase(), { nome: cosa.charAt(0).toUpperCase() + cosa.slice(1), quanti });
  }
  return [
    ...[...monete].map(([che, quante]) => ({
      nome: `${conMigliaia(quante)} ${che}`,
      quanti: 1,
      monete: { quante, che },
    })),
    ...cose.values(),
  ];
}

/** «200 mo in tre: 66 a testa, ne restano 2.» */
export function aTesta(quante: number, quanti: number): string {
  if (quanti < 2) return "";
  const parte = Math.floor(quante / quanti),
    resto = quante % quanti;
  if (!parte) return "";
  return `${conMigliaia(parte)} a testa${resto ? `, ${resto === 1 ? "ne resta 1" : `ne restano ${resto}`}` : ""}`;
}

/** Chi ha preso che cosa, scritto nella nota da cui viene: «[[Leandro]] 1 × Pozione di guarigione (Ruota rotta)». */
export type Presa = { chi: string; quanti: number; che: string };
export function leggiPresa(v: unknown): Presa | null {
  const m = /^(\[\[[^\]]+\]\])\s+(\d+)\s*×\s*(.+)$/u.exec(testo(v));
  return m && { chi: m[1]!, quanti: Number(m[2]), che: m[3]!.trim() };
}
export const scriviPresa = (x: Presa): string => `${x.chi} ${x.quanti} × ${x.che}`;

/** Quanti ne dice il dettaglio di un legame: «×3» sono tre, niente è uno. `null` se dice altro. */
export function quantiNe(detto: string): number | null {
  if (!detto) return 1;
  const m = /^×\s*(\d+)$/.exec(detto);
  return m ? Number(m[1]) : null;
}
/** Quanti se ne danno con un clic: uno alla volta se sono pochi, la parte di ognuno se sono venti frecce. */
export const perVolta = (quanti: number, gruppo: number): number => (quanti <= 6 ? 1 : Math.ceil(quanti / gruppo));
