// BOTTINO: quello che si è trovato, scritto come si parla («200 mo, una spada d'argento»), un pezzo per volta.
import { conMigliaia, moneta, type Somma } from "./cassa";
import { destinazione } from "./modello";

export type Pezzo = {
  nome: string;
  /** Se sono monete, quante e quali: si dividono, non diventano un oggetto. */
  monete?: Somma;
};

const MONETE = /^(?:circa\s+)?(\d[\d.]*)\s+(m[oaerp]|monet[ae](?:\s+(?:d['’]\s*|di\s+)\p{L}+)?)$/iu;
/** «100 mo e gioielli»: quello che viene dopo le monete è sempre un'altra cosa. */
const DOPO_LE_MONETE = /(\d\s+(?:m[oaerp]|monet[ae](?:\s+(?:d['’]\s*|di\s+)\p{L}+)?))\s+e(?=\s)/giu;
const ARTICOLO = /^(?:un['’]\s*|un[oa]?\s+|il\s+|l['’]\s*|l[oae]\s+|i\s+|gli\s+)/iu;

export function pezziDiBottino(t: string): Pezzo[] {
  const cose = new Map<string, Pezzo>(),
    monete = new Map<string, number>();
  // Le virgole dentro un link sono del suo nome. «Corda e rampino» resta un pezzo solo, «una spada e un elmo» no.
  for (const x of t
    .replace(DOPO_LE_MONETE, "$1,")
    .split(/[,;\n](?![^[]*\]\])|\.(?=\s|$)|\s+e\s+(?=\d|un[oa]?\s|(?:un|l)['’]|(?:il|lo|la|i|gli|le)\s|\[\[)/iu)) {
    const scritto = x.trim().replace(/^e\s+/i, "");
    const link = /^[^[]*(\[\[[^\]]+\]\])/.exec(scritto)?.[1];
    const nome = link ? destinazione(link).split("/").pop()! : scritto.replace(ARTICOLO, "").trim();
    if (!nome) continue;
    const m = MONETE.exec(nome);
    if (m) {
      // Venti monete in due tasche sono quaranta.
      const che = moneta(m[2]!);
      monete.set(che, (monete.get(che) ?? 0) + Number(m[1]!.replaceAll(".", "")));
    } else if (!cose.has(nome.toLowerCase()))
      cose.set(nome.toLowerCase(), { nome: nome.charAt(0).toUpperCase() + nome.slice(1) });
  }
  return [
    ...[...monete].map(([che, quante]) => ({ nome: `${conMigliaia(quante)} ${che}`, monete: { quante, che } })),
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
