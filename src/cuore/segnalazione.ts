// UNA SEGNALAZIONE: i dati tecnici che servono a capire un problema. Mai nomi di note, percorsi o testi del mondo.
export type Tecnici = {
  gdr: string;
  obsidian: string;
  dispositivo: string;
  atlas: string;
  gioco: string;
  note: number;
  tema: string;
  plugin: string[];
  errori: string[];
};
const MODULO = "https://github.com/neokon91/GDR/issues/new";
/** Oltre, qualche browser taglia l'indirizzo. */
const LUNGO = 1500;

/** Di un errore resta che cosa è andato storto: percorsi, link e testi fra virgolette potrebbero venire dalle note. */
export const anonimo = (e: unknown): string =>
  (e instanceof Error ? `${e.name}: ${e.message}` : String(e))
    .split("\n")[0]!
    .replace(/\[\[[^\]]*\]\]/g, "[[…]]")
    .replace(/(["'«“`]).*?(["'»”`])/g, "$1…$2")
    .replace(/\S*[\\/]\S*/g, "…")
    .replace(/\S+\.(?:md|canvas|png|jpe?g|webp|ya?ml|json)\b/gi, "…")
    .slice(0, 160);

const ultimi: string[] = [];
const QUANTI = 5;
/** Tiene gli ultimi, uno per tipo: chi segnala non deve cercarli nella console. */
export function ricorda(e: unknown) {
  const x = anonimo(e);
  if (!ultimi.includes(x)) ultimi.push(x);
  if (ultimi.length > QUANTI) ultimi.shift();
}
export const errori = (): string[] => [...ultimi];

export const tecnici = (t: Tecnici): string =>
  [
    `GDR ${t.gdr}`,
    `Obsidian ${t.obsidian}, ${t.dispositivo}`,
    `Atlas VTT ${t.atlas || "assente"}`,
    `Gioco: ${t.gioco || "nessuno"}`,
    `Note del mondo: ${t.note}`,
    `Tema: ${t.tema || "predefinito"}`,
    ...(t.errori.length ? ["Ultimi errori:", ...t.errori.map((e) => `- ${e}`)] : []),
    `Altri plugin: ${t.plugin.join(", ") || "nessuno"}`,
  ].join("\n");

export const indirizzo = (dati: string): string =>
  `${MODULO}?template=problema.yml&versioni=${encodeURIComponent(dati.slice(0, LUNGO))}`;
