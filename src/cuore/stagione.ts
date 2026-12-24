// STAGIONE: fra un'avventura e l'altra passano mesi. Un dado per ogni insediamento, casata e rifugio; niente si scrive da sé.
export type Annata = { detto: string; verso: 1 | 0 | -1 };
/** Come è andata un'annata in un insediamento, con 2d6. Chi ha carestie o pericoli in corso tira peggio. */
export function annata(totale: number): Annata {
  if (totale <= 3) return { detto: "un anno da dimenticare: raccolti persi, gente che parte", verso: -1 };
  if (totale <= 5) return { detto: "un anno magro, e qualcuno ne approfitta", verso: 0 };
  if (totale <= 9) return { detto: "un anno come gli altri", verso: 0 };
  if (totale <= 11) return { detto: "un buon anno: si costruisce e si fa festa", verso: 0 };
  return { detto: "un anno d'oro: arrivano mercanti e gente nuova", verso: 1 };
}
const FAMIGLIA = [
  "un lutto divide gli eredi",
  "un matrimonio rinnova un'alleanza, o ne rompe un'altra",
  "nasce un erede",
  "un vecchio debito torna a galla",
  "un parente lontano si presenta alla porta",
  "nessuna novità, ed è già qualcosa",
];
export const inFamiglia = (d6: number): string => FAMIGLIA[Math.max(1, Math.min(6, d6)) - 1]!;
