/** @file Elenchi spuntabili e a progressione. */
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { compiuti, leggiRighe, ricorda, scriviRiga, type Riga } from "../cuore/meccaniche";
import { campoLibero, type Campo } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { CampoNota } from "./campo";
import { Aggiungi, ConLink, Icona, prontoDentro } from "./comuni";

const TOTALI = 6;
type Props = {
  p: Nucleo;
  nota: Nota;
  campo: Campo;
  /** Mostra il campo per aggiungere una riga. */
  aggiungi?: boolean;
  /** Contenuto che segue il testo di una riga. */
  coda?: (r: Riga, cambia: (r: Riga) => void) => ComponentChildren;
  /** Stato di completamento determinato esternamente. */
  fatta?: (r: Riga) => boolean;
  solo?: (r: Riga) => boolean;
  /** Notifica del completamento di una riga. */
  compiuta?: (testo: string) => void;
};
/** Elenco con spunte o avanzamenti. Un clic sul testo lo modifica; una riga vuota è rimossa. */
export function Righe({ p, nota, campo, aggiungi = true, coda, fatta, solo, compiuta }: Props) {
  const [scrive, setScrive] = useState(-1);
  const conPassi = campo.segno === "passi",
    righe = leggiRighe(nota.fm[campo.chiave], conPassi ? TOTALI : 0);
  // Il valore è riletto al momento della scrittura, per gestire clic ravvicinati.
  const cambia = (fn: (r: Riga[]) => Riga[]) => p.annulla.insieme(() => scrivi(fn));
  const scrivi = async (fn: (r: Riga[]) => Riga[]) => {
    const finite: string[] = [];
    let mutata: [string, string] | null = null;
    await p.note.cambiaFm(nota.file, (fm) => {
      const prima = leggiRighe(fm[campo.chiave], conPassi ? TOTALI : 0),
        dopo = fn(prima).filter((r) => r.testo);
      // Aggiorna i dettagli associati a una scena rinominata.
      const i =
        campo.chiave === "scene" && prima.length === dopo.length
          ? prima.findIndex((r, k) => r.testo !== dopo[k]!.testo)
          : -1;
      if (i >= 0) mutata = [prima[i]!.testo, dopo[i]!.testo];
      for (const t of compiuta ? compiuti(prima, dopo) : []) finite.push(t);
      if (campo.chiave === "progetti")
        for (const t of compiuti(prima, dopo)) ricorda(fm, p.tempo.adesso(), `obiettivo raggiunto, ${t}`);
      if (dopo.length) fm[campo.chiave] = dopo.map(scriviRiga);
      else delete fm[campo.chiave];
    });
    if (mutata) await p.scene.rinomina(nota.file, mutata[0], mutata[1]);
    for (const t of finite) compiuta?.(t);
  };
  const una = (i: number, nuova: (r: Riga) => Riga) => void cambia((x) => x.map((r, k) => (k === i ? nuova(r) : r)));
  const passo = (i: number, v: number) =>
    una(i, (r) => ({ ...r, passi: Math.max(0, Math.min(r.totali, r.passi + v)) }));
  return (
    <div class="gdr-righe">
      <ul>
        {righe.map((r, i) =>
          solo && !solo(r) ? null : (
            <li key={i} class={(fatta ? fatta(r) : r.fatta) ? "gdr-fatta" : ""}>
              {campo.segno === "spunta" && (
                <input
                  type="checkbox"
                  aria-label={r.testo}
                  checked={r.fatta}
                  onChange={(e) => {
                    const si = e.currentTarget.checked;
                    una(i, (x) => ({ ...x, fatta: si }));
                  }}
                />
              )}
              {conPassi && (
                <span class="gdr-passo">
                  <button
                    class="gdr-x clickable-icon"
                    aria-label={`Rimuovi un passo: ${r.testo}`}
                    onClick={() => passo(i, -1)}
                  >
                    <Icona nome="minus" />
                  </button>
                  <b>
                    {r.passi}/{r.totali}
                  </b>
                  <button
                    class="gdr-x clickable-icon"
                    aria-label={`Aggiungi un passo: ${r.testo}`}
                    onClick={() => passo(i, 1)}
                  >
                    <Icona nome="plus" />
                  </button>
                </span>
              )}
              {scrive === i ? (
                <span
                  ref={prontoDentro}
                  class="gdr-riga-testo"
                  onFocusOut={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setScrive(-1);
                  }}
                >
                  <CampoNota
                    p={p}
                    campo={campoLibero(campo.chiave, campo.etichetta)}
                    valore={r.testo}
                    scrivi={(v) => una(i, (x) => ({ ...x, testo: testo(v) }))}
                  />
                  {conPassi && (
                    <label>
                      Passi{" "}
                      <input
                        type="number"
                        min={2}
                        max={12}
                        value={r.totali}
                        onChange={(e) => {
                          const n = Math.max(2, Math.min(12, Number(e.currentTarget.value) || TOTALI));
                          una(i, (x) => ({ ...x, totali: n, passi: Math.min(n, x.passi) }));
                        }}
                      />
                    </label>
                  )}
                </span>
              ) : (
                <span
                  class="gdr-riga-testo gdr-valore"
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("a, button")) setScrive(i);
                  }}
                >
                  <span>
                    <ConLink p={p} testo={r.testo} da={nota.file.path} /> {coda?.(r, (x) => una(i, () => x))}
                  </span>
                  <button class="gdr-x clickable-icon" aria-label={`Modifica ${r.testo}`} onClick={() => setScrive(i)}>
                    <Icona nome="pencil" />
                  </button>
                </span>
              )}
            </li>
          ),
        )}
      </ul>
      {aggiungi && (
        <Aggiungi
          p={p}
          id={nota.file.path + campo.chiave}
          etichetta={campo.aiuto || campo.etichetta}
          fatto={(t) => void cambia((x) => [...x, { testo: t, fatta: false, passi: 0, totali: conPassi ? TOTALI : 0 }])}
        />
      )}
    </div>
  );
}
