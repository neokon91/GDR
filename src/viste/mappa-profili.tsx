// MAPPA DEI PROFILI: le note di un tipo disposte fra due assi. Chi sta vicino si somiglia; gli angoli vuoti sono idee.
import { useState } from "preact/hooks";
import type { Tipo } from "../cuore/modello";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

const LATO = 100,
  BORDO = 13,
  PASSO = (LATO - 2 * BORDO) / 4;
const dove = (v: number) => BORDO + (v - 1) * PASSO;

/** Gli assi che almeno due note hanno scelto, dai più usati. */
export function assiUsati(tipo: Tipo, note: Nota[]) {
  return tipo.campi
    .filter((c) => c.asse)
    .map((c) => ({ c, quante: note.filter((n) => numero(n.fm[c.chiave]) !== undefined).length }))
    .filter((x) => x.quante > 1)
    .sort((a, b) => b.quante - a.quante)
    .map((x) => x.c);
}

export function MappaProfili({ p, tipo, note }: { p: Nucleo; tipo: Tipo; note: Nota[] }) {
  const assi = assiUsati(tipo, note);
  const [x, setX] = useState(assi[0]?.chiave ?? ""),
    [y, setY] = useState(assi[1]?.chiave ?? "");
  const [ax, ay] = [assi.find((c) => c.chiave === x) ?? assi[0]!, assi.find((c) => c.chiave === y) ?? assi[1]!];
  // Più note nello stesso punto si leggono in colonna.
  const punti = new Map<string, { px: number; py: number; note: Nota[] }>();
  for (const n of note) {
    const [vx, vy] = [numero(n.fm[ax.chiave]), numero(n.fm[ay.chiave])];
    if (vx === undefined || vy === undefined) continue;
    const k = `${vx}-${vy}`,
      q = punti.get(k) ?? { px: vx, py: vy, note: [] };
    q.note.push(n);
    punti.set(k, q);
  }
  const senza = note.length - [...punti.values()].reduce((s, q) => s + q.note.length, 0);
  const scegli = (etichetta: string, valore: string, metti: (v: string) => void, tranne: string) => (
    <label class="gdr-riga">
      <span class="gdr-piano">{etichetta}</span>
      <select class="dropdown" value={valore} onChange={(e) => metti(e.currentTarget.value)}>
        {assi.map((c) => (
          <option key={c.chiave} value={c.chiave} disabled={c.chiave === tranne}>
            {c.poli.join(" – ")}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div>
      <div class="gdr-riga">
        {scegli("In orizzontale", ax.chiave, setX, ay.chiave)}
        {scegli("In verticale", ay.chiave, setY, ax.chiave)}
      </div>
      <div class="gdr-mappa-profili">
        <span class="gdr-lato-su">{ay.poli[1]}</span>
        <span class="gdr-lato-giu">{ay.poli[0]}</span>
        <span class="gdr-lato-sinistra">{ax.poli[0]}</span>
        <span class="gdr-lato-destra">{ax.poli[1]}</span>
        {[...punti.values()].map((q) => (
          <div
            key={`${q.px}-${q.py}`}
            class="gdr-punto-profilo"
            style={{ insetInlineStart: `${dove(q.px)}%`, insetBlockEnd: `${dove(q.py)}%` }}
          >
            {q.note.map((n) => (
              <button key={n.file.path} class="gdr-lieve gdr-piccolo" onClick={() => void p.note.apri(n.file)}>
                {n.nome}
              </button>
            ))}
          </div>
        ))}
      </div>
      {senza > 0 && (
        <p class="gdr-piano">
          {senza === 1 ? "Una nota non ha" : `${senza} note non hanno`} un valore su entrambi gli assi.
        </p>
      )}
    </div>
  );
}
