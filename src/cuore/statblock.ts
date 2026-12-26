// STATBLOCK DI ATLAS PER UN GIOCO QUALSIASI: un modulo con `statblock: true` non ha un modello disegnato a mano, e questo
// lo ricava dai suoi campi. Così i segnalini hanno punti e scheda anche in un gioco inventato.
import type { Campo, Modulo } from "./modello";

/** Come quelli di serie: sempre lo stesso per lo stesso gioco, e riconoscibile come nostro dalla fine. */
export function idStatblock(gioco: string): string {
  let h = 7;
  for (const c of gioco) h = (h * 31 + c.charCodeAt(0)) % 46656;
  return `creatura-${gioco.replace(/_/g, "-")}-it-gdr${h.toString(36).padStart(3, "0")}`;
}
export const nomeStatblock = (m: Modulo): string =>
  `Creatura ${m.nome.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || m.id}.atlastemplate`;

const TIPI: Partial<Record<Campo["tipo"], string>> = { numero: "number", testo: "text" };

export function scriviStatblock(m: Modulo): string {
  const campi = (m.campi.creatura ?? m.campi.personaggio ?? []).filter((c) => TIPI[c.tipo] && !c.gruppo),
    // I punti sono i primi che hanno un massimo: `pf` e `pf_max`. Quelli di adesso li tiene il segnalino.
    massimo = campi.find((c) => c.chiave.endsWith("_max") && campi.some((x) => `${x.chiave}_max` === c.chiave)),
    ora = massimo?.chiave.slice(0, -4);
  const mostrati = campi.filter((c) => c.chiave !== ora);
  const inRiga = mostrati.filter((c) => c !== massimo);
  const righe = Array.from({ length: Math.ceil(inRiga.length / 3) }, (_, i) => inRiga.slice(i * 3, i * 3 + 3));
  return `${JSON.stringify(
    {
      format: "atlas-statblock-template",
      version: 1,
      id: idStatblock(m.id),
      description: `Creatura di ${m.nome}, ricavata dal gioco dal plugin GDR.`,
      fields: [
        { key: "name", label: "Nome", type: "text" },
        { key: "image", label: "Ritratto", type: "image" },
        ...mostrati.map((c) => ({
          key: c.chiave,
          label: c === massimo ? c.etichetta.replace(/\s*(\(massimo\)|massimi|massimo)$/i, "") : c.etichetta,
          type: c.chiave === "danno" ? "dice" : TIPI[c.tipo]!,
          ...(c === massimo && { meaning: "hit-points" }),
        })),
      ],
      header: { hidden: ["level", "type", "description"] },
      layout: {
        maxColumns: 1,
        columnWidth: 22,
        blocks: righe.map((r, i) => ({
          id: `gdrriga${i}`,
          type: "row",
          align: "start",
          blocks: r.map((c, j) => ({ id: `gdrc${i}x${j}`, type: "stat", field: c.chiave, look: "run-in" })),
        })),
      },
      sample: { name: "Nome della creatura" },
    },
    null,
    2,
  )}\n`;
}
