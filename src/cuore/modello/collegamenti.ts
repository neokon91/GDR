/** @file Nomi dei file e collegamenti `[[ ]]` di Obsidian. */
import { testo } from "../valori";

/** Nome valido come file su tutti i sistemi e come destinazione di un `[[link]]`. */
export function nomeFile(nome: string): string {
  const pulito = [...nome.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ")]
    .slice(0, 120)
    .join("")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  // Nomi riservati di Windows.
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(pulito) ? `${pulito}_` : pulito;
}

/** Il titolo di una nota inizia sempre con la maiuscola. */
export const titolo = (nome: string) => nomeFile(nome).replace(/^\p{Ll}/u, (x) => x.toUpperCase());
/** Percorso di un collegamento nelle proprietà: `[[Aster|la città]]` restituisce `Aster`. */
export function destinazione(link: unknown): string {
  const t = testo(link),
    m = /^\[\[([^\]|#]+)/.exec(t);
  return (m?.[1] ?? t).trim();
}

/** Motivo di una relazione, scritto come testo del collegamento: `[[Voss|gli ha ucciso il fratello]]`. */
export const motivo = (link: unknown): string => /^\[\[[^\]|]+\|([^\]]*)\]\]$/.exec(testo(link))?.[1]?.trim() ?? "";
/** Sostituisce il motivo di un collegamento; se vuoto, lo rimuove. */
export function conMotivo(link: string, perche: string): string {
  const dove = /^\[\[([^\]|]+)/.exec(link)?.[1] ?? link;
  // Parentesi quadre e barre verticali non sono ammesse nel testo di un collegamento.
  const pulito = perche
    .replace(/[[\]|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `[[${dove}${pulito && `|${pulito}`}]]`;
}

/** Nomi citati con `[[ ]]` privi di una nota. */
export const daCreare = (t: string, ce: (link: string) => boolean): string[] => [
  ...new Set((t.match(/\[\[[^\]]+\]\]/g) ?? []).filter((l) => !ce(l)).map(destinazione)),
];
/** Sostituisce i `[[link]]` con il loro nome, per l'uso esterno a Obsidian. */
export const senzaLink = (t: string): string =>
  t.replace(/!?\[\[([^\]]+)\]\]/g, (_, l: string) => {
    const [d = "", alias] = l.split("|");
    return alias ?? d.split("/").pop()!.replace("#", " ");
  });
/** Formati di file ammessi per immagini e mappe. */
export const eImmagine = (path: string) => /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(path);
export const eMappa = (path: string) =>
  /\.(png|jpe?g|webp|svg|avif|atlasmap|canvas|excalidraw|excalidraw\.md)$/i.test(path);
