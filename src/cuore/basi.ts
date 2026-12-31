/** @file Generazione delle basi di Obsidian per consultare il mondo, con una vista per tipo di nota. */
import { stringify } from "yaml";
import { aParte, type Modello, type Tipo } from "./modello";

/** Numero di colonne visibili senza scorrimento orizzontale. */
const COLONNE = 6;
/** Numero minimo di assi per la vista di confronto. */
const COLONNE_ASSI = 5;
/** Nome della vista, uguale a quello della cartella. */
export const nomeVista = (t: Tipo): string => t.cartella.split("/").pop()!;

export function basi(m: Modello): string {
  const tipi = m.tipi.filter((t) => !t.uno);
  const colonne = (t: Tipo) => [
    ...(t.generi.length ? ["genere"] : []),
    ...new Set([
      ...t.scheda.riga,
      ...t.scheda.legami.filter((x) => !x.startsWith("-")),
      ...(t.scheda.riga.length ? [] : t.campi.filter((c) => !aParte(c)).map((c) => c.chiave)),
    ]),
  ];
  const nomi: Record<string, { displayName: string }> = {
    "file.name": { displayName: "Nome" },
    "file.mtime": { displayName: "Ultima modifica" },
    "note.tipo": { displayName: "Nota" },
    "note.genere": { displayName: "Tipo" },
  };
  for (const t of tipi)
    for (const k of [...colonne(t), ...t.campi.filter((c) => c.asse).map((c) => c.chiave)]) {
      const nome = t.campi.find((c) => c.chiave === k)?.etichetta ?? m.relazioni.find((r) => r.id === k)?.etichetta;
      if (nome) nomi[`note.${k}`] ??= { displayName: nome };
    }
  // Mostra la traduzione dei valori definiti da Atlas («active»).
  const formule: Record<string, string> = {};
  const colonna = (t: Tipo, k: string) => {
    const opzioni = t.campi.find((c) => c.chiave === k)?.opzioni ?? [];
    if (opzioni.every((o) => o.valore === o.nome)) return k;
    formule[k] ??= opzioni.reduceRight((altro, o) => `if(${k} == "${o.valore}", "${o.nome}", ${altro})`, k);
    nomi[`formula.${k}`] ??= nomi[`note.${k}`]!;
    return `formula.${k}`;
  };
  const ordine = (t: Tipo, quante: number) => [
    "file.name",
    ...colonne(t)
      .slice(0, quante)
      .map((k) => colonna(t, k)),
  ];
  const viste = tipi.map((t) => ({ t, tabella: ordine(t, COLONNE), galleria: ordine(t, 2) }));
  const perNome = [{ property: "file.name", direction: "ASC" }];
  return stringify(
    {
      filters: { and: ["!note.tipo.isEmpty()", '!file.inFolder("_gdr")'] },
      ...(Object.keys(formule).length && { formulas: formule }),
      properties: nomi,
      views: [
        {
          type: "table",
          name: "Tutto",
          order: ["file.name", "tipo", "genere", "file.mtime"],
          sort: [{ property: "file.mtime", direction: "DESC" }],
        },
        ...viste.map(({ t, tabella }) => ({
          type: "table",
          name: nomeVista(t),
          filters: { and: [`tipo == "${t.id}"`] },
          order: tabella,
          sort: perNome,
        })),
        // Vista di confronto con gli assi in colonna, ordinabili.
        ...tipi
          .filter((t) => t.campi.filter((c) => c.asse).length >= COLONNE_ASSI)
          .map((t) => ({
            type: "table",
            name: `${nomeVista(t)}, assi`,
            filters: { and: [`tipo == "${t.id}"`] },
            order: ["file.name", "genere", ...t.campi.filter((c) => c.asse).map((c) => c.chiave)],
            columnSize: Object.fromEntries(t.campi.filter((c) => c.asse).map((c) => [`note.${c.chiave}`, 170])),
            sort: perNome,
          })),
        ...viste
          .filter(({ t }) => t.scheda.immagine === "ritratto")
          .map(({ t, galleria }) => ({
            type: "cards",
            name: `${nomeVista(t)}, galleria`,
            filters: { and: [`tipo == "${t.id}"`] },
            order: galleria,
            sort: perNome,
            image: "note.immagine",
          })),
      ],
    },
    { lineWidth: 0 },
  );
}
