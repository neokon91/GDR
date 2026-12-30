// TEMI: i nomi. I colori stanno in `src/stile/28-temi.css`, una classe per tema con la versione chiara e quella scura.
export type Tema = { id: string; nome: string; descrizione: string };

export const TEMI: Tema[] = [
  { id: "", nome: "Obsidian", descrizione: "L'aspetto scelto in Obsidian, compresi i temi della comunità" },
  { id: "ardesia", nome: "Ardesia", descrizione: "Moderno e neutro, per l'uso prolungato" },
  { id: "pergamena", nome: "Pergamena", descrizione: "Carta e inchiostro, testo con le grazie" },
  { id: "bosco", nome: "Bosco", descrizione: "Verdi spenti" },
  { id: "abisso", nome: "Abisso", descrizione: "Blu notte e oro; acqua chiara di giorno" },
  { id: "brace", nome: "Brace", descrizione: "Carbone e arancio" },
  { id: "contrasto", nome: "Alto contrasto", descrizione: "Bordi e testi netti, per una lettura più facile" },
];
/** Il tema di un mondo nuovo. */
export const TEMA_INIZIALE = "ardesia";

export const classeTema = (id: string) => (id && TEMI.some((t) => t.id === id) ? `gdr-tema-${id}` : "");
/** Le classi del corpo della finestra con questo tema: via quella di prima, le altre restano. */
export function conTema(classi: string[], id: string): string[] {
  const nuova = classeTema(id);
  return [...classi.filter((c) => !c.startsWith("gdr-tema-")), ...(nuova ? [nuova] : [])];
}
