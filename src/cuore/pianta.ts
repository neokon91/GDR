// PIANTA: un dungeon generato da Atlas è una scena con un segnaposto per stanza, e una nota sua con un titolo per ognuno.
// Da lì vengono le stanze del luogo; e quello che si scrive nelle stanze torna sotto quei titoli, dove il segnaposto lo mostra.
import { senzaLink } from "./modello";
import type { Stanza } from "./stanze";
import { oggetto, testo } from "./valori";

/** La nota di una scena generata; niente per una scena qualsiasi. */
export function notaDellaScena(atlasmap: string): string | null {
  try {
    const { pins } = oggetto(oggetto(oggetto(JSON.parse(atlasmap)).state).objects);
    const uno = Object.values(oggetto(pins))
      .map(oggetto)
      .find((x) => testo(x.id).startsWith("pin_dungeon_"));
    return testo(uno?.notePath).split("#")[0] || null;
  } catch {
    return null;
  }
}

const TITOLO = /^## (\S+)(?: · (.+))?$/;
/** Da piedi a metri come nei manuali italiani: 5 ft sono 1,5 m. */
const inMetri = (s: string) =>
  s.replace(
    /(\d+(?:[.,]\d+)?) ft\b/g,
    (_, n: string) => `${String((Number(n.replace(",", ".")) * 3) / 10).replace(".", ",")} m`,
  );

export type DallaPianta = { numero: string; nome: string; pianta: string };
export function stanzeDiAtlas(nota: string): DallaPianta[] {
  return nota.split(/^(?=## )/m).flatMap((pezzo) => {
    const [prima = "", ...resto] = pezzo.split("\n"),
      m = TITOLO.exec(prima.trim());
    if (!m) return [];
    return [{ numero: m[1]!, nome: m[2] ?? `Stanza ${m[1]}`, pianta: inMetri(senzaNostro(resto.join("\n")).trim()) }];
  });
}
/** Quelle che nell'elenco non ci sono ancora. */
export const nuove = (dallaPianta: DallaPianta[], gia: Stanza[]) =>
  dallaPianta.filter((x) => !gia.some((s) => s.numero === x.numero));

const APRE = "%%gdr: si cambia nella nota del luogo%%";
const NOSTRO = /\n*%%gdr:[^%]*%%[\s\S]*?%%\/gdr%%/g;
const senzaNostro = (s: string) => s.replace(NOSTRO, "");
const racconta = (s: Stanza) =>
  [
    s.nome !== `Stanza ${s.numero}` && `**${s.nome}**`,
    s.vista,
    s.nasconde && `*Nascosto:* ${s.nasconde}`,
    s.bottino && `*Tesoro:* ${s.bottino}`,
  ]
    .filter(Boolean)
    .join("\n\n");

/** La nota di Atlas con dentro quello che si è scritto delle stanze. Titoli e testo di Atlas, e quello aggiunto lì a mano, restano. */
export function conStanzeScritte(nota: string, stanze: Stanza[]): string {
  return nota
    .split(/^(?=## )/m)
    .map((pezzo) => {
      const m = TITOLO.exec(pezzo.split("\n")[0]!.trim()),
        s = m && stanze.find((x) => x.numero === m[1]);
      if (!s) return pezzo;
      // Il nome che Atlas ha già nel titolo non si ripete.
      const dice = racconta(senzaLink(s.nome) === m[2] ? { ...s, nome: `Stanza ${s.numero}` } : s);
      return `${senzaNostro(pezzo).trimEnd()}${dice && `\n\n${APRE}\n${dice}\n%%/gdr%%`}\n\n`;
    })
    .join("")
    .replace(/\n+$/, "\n");
}
