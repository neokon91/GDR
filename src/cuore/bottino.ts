// BOTTINO: quello che si è trovato, scritto come si parla («200 mo, una spada d'argento»), un pezzo per volta.
import { destinazione } from "./modello";

export type Pezzo = {
  nome: string;
  /** Se sono monete, quante e quali: si dividono, non diventano un oggetto. */ monete?: [number, string];
};

const MONETE = /^(?:circa\s+)?(\d[\d.]*)\s+(m[oaerp]|monete?(?:\s+(?:d['’]\s*|di\s+)\p{L}+)?)$/iu;
const ARTICOLO = /^(?:un['’]\s*|un[oa]?\s+|il\s+|l['’]\s*|l[oae]\s+|i\s+|gli\s+)/iu;

export function pezziDiBottino(t: string): Pezzo[] {
  const visti = new Set<string>();
  return (
    t
      // Le virgole dentro un link sono del suo nome. «Corda e rampino» resta un pezzo solo, «una spada e un elmo» no.
      .split(/[,;\n](?![^[]*\]\])|\.(?=\s|$)|\s+e\s+(?=\d|un[oa]?\s|un['’]|\[\[)/iu)
      .flatMap((x): Pezzo[] => {
        const scritto = x.trim().replace(/^e\s+/i, "");
        const link = /^[^[]*(\[\[[^\]]+\]\])/.exec(scritto)?.[1];
        const nome = link ? destinazione(link).split("/").pop()! : scritto.replace(ARTICOLO, "").trim();
        if (!nome || visti.has(nome.toLowerCase())) return [];
        visti.add(nome.toLowerCase());
        const m = MONETE.exec(nome);
        if (m) return [{ nome, monete: [Number(m[1]!.replaceAll(".", "")), m[2]!] }];
        return [{ nome: nome.charAt(0).toUpperCase() + nome.slice(1) }];
      })
  );
}

/** «200 mo in tre: 66 a testa, ne restano 2.» */
export function aTesta(quante: number, quanti: number): string {
  if (quanti < 2) return "";
  const parte = Math.floor(quante / quanti),
    resto = quante % quanti;
  if (!parte) return "";
  return `${parte.toLocaleString("it-IT")} a testa${resto ? `, ${resto === 1 ? "ne resta 1" : `ne restano ${resto}`}` : ""}`;
}
