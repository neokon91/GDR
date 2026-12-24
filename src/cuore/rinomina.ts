// RINOMINA: i `[[link]]` che Obsidian non aggiorna. Lui segue quelli nella prosa e le proprietà che sono solo un link;
// restano indietro quelli dentro una frase («corrompe il guardiano di [[Aster]]») e quelli nei nostri blocchi.
import { parseDocument, visit } from "yaml";

/** Dove porta adesso un link; null se va lasciato com'è. */
export type Cambia = (destinazione: string) => string | null;

export const cambiaLink = (t: string, cambia: Cambia): string =>
  t.replace(/\[\[([^\]|#]+)([^\]]*)\]\]/g, (tutto, dove: string, resto: string) => {
    const nuovo = cambia(dove.trim());
    return nuovo ? `[[${nuovo}${resto}]]` : tutto;
  });

/** Lo stesso valore coi link cambiati, a qualunque profondità. Se non cambia niente torna lui stesso. */
export function cambiaValore(v: unknown, cambia: Cambia): unknown {
  if (typeof v === "string") return cambiaLink(v, cambia);
  if (Array.isArray(v)) {
    const nuovi = v.map((x) => cambiaValore(x, cambia));
    return nuovi.some((x, i) => x !== v[i]) ? nuovi : v;
  }
  if (v && typeof v === "object") {
    const nuovi = Object.entries(v).map(([k, x]) => [k, cambiaValore(x, cambia)] as const);
    return nuovi.some(([k, x]) => x !== (v as Record<string, unknown>)[k]) ? Object.fromEntries(nuovi) : v;
  }
  return v;
}

/** I link nei blocchi ```gdr-…```. Dove c'è YAML si cambia il valore, non il testo: un apostrofo nel nome lo romperebbe. */
export function cambiaBlocchi(nota: string, cambia: Cambia): string {
  return nota.replace(
    /^(```gdr-[^\n]*\n)([\s\S]*?)(^```[ \t]*$)/gm,
    (tutto, apre: string, corpo: string, chiude: string) => {
      if (!corpo.includes("[[") || cambiaLink(corpo, cambia) === corpo) return tutto;
      const doc = parseDocument(corpo);
      // Una tabella non è YAML: una voce per riga.
      if (doc.errors.length || apre.startsWith("```gdr-tabella")) return apre + cambiaLink(corpo, cambia) + chiude;
      visit(doc, {
        Scalar(_, n) {
          if (typeof n.value === "string") n.value = cambiaLink(n.value, cambia);
        },
      });
      return apre + doc.toString({ lineWidth: 0 }) + chiude;
    },
  );
}
