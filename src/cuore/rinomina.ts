/**
 * @file Aggiornamento dei collegamenti non gestiti da Obsidian alla ridenominazione di una nota: quelli contenuti in
 * frasi delle proprietà e nei blocchi `gdr-…`.
 */
import { parseDocument, visit } from "yaml";

/** Nuova destinazione di un collegamento; `null` se invariata. */
type Cambia = (destinazione: string) => string | null;

export const cambiaLink = (t: string, cambia: Cambia): string =>
  t.replace(/\[\[([^\]|#]+)([^\]]*)\]\]/g, (tutto, dove: string, resto: string) => {
    const nuovo = cambia(dove.trim());
    return nuovo ? `[[${nuovo}${resto}]]` : tutto;
  });

/** Aggiorna i collegamenti a qualsiasi livello di annidamento. Se nulla cambia restituisce il valore originale. */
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

/**
 * Collegamenti nei blocchi `gdr-…`. Nei blocchi YAML è modificato il valore e non il testo, per gestire i caratteri
 * speciali.
 */
export function cambiaBlocchi(nota: string, cambia: Cambia): string {
  return nota.replace(
    /^(```gdr-[^\n]*\n)([\s\S]*?)(^```[ \t]*$)/gm,
    (tutto, apre: string, corpo: string, chiude: string) => {
      if (!corpo.includes("[[") || cambiaLink(corpo, cambia) === corpo) return tutto;
      const doc = parseDocument(corpo);
      // Le tabelle non sono in YAML: una voce per riga.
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
