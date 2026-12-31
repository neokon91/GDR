// CHE COSA MANCA: i nomi di ciò che una sezione può ancora contenere, sotto quello che c'è già. Si preme il nome e si scrive
// lì, o si sceglie la nota da collegare. È sempre lo stesso pezzo, così si sa dove cercare.
import { useState } from "preact/hooks";
import { chiaveLegame, nomeDa, type Campo, type Tipo } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

const IN_VISTA = 6;

export type Mancante = { chiave: string; nome: string; aiuto?: string; fai: () => void };
export function RigaMancanti({ titolo, voci }: { titolo: string; voci: Mancante[] }) {
  const [tutte, setTutte] = useState(false);
  if (!voci.length) return null;
  const altre = voci.length - IN_VISTA;
  // Una sola nascosta occupa quanto il pulsante che la mostra.
  const viste = tutte || altre <= 1 ? voci : voci.slice(0, IN_VISTA);
  return (
    <p class="gdr-manca">
      <span>{titolo}</span>
      <span>
        {viste.map((v) => (
          <button key={v.chiave} class="gdr-lieve gdr-vuoto" title={v.aiuto} onClick={v.fai}>
            {v.nome}
          </button>
        ))}
        {viste.length < voci.length && (
          <button class="gdr-lieve gdr-altri" aria-expanded={false} onClick={() => setTutte(true)}>
            altri {altre}
          </button>
        )}
      </span>
    </p>
  );
}

/** I campi vuoti e le relazioni di una sezione. `relazioni`: le chiavi del modello, `-` davanti se lette dall'altro capo. */
export function Manca(props: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  campi: Campo[];
  relazioni?: string[];
  comincia: (c: Campo) => void;
}) {
  const { p, nota, tipo, campi, relazioni = [], comincia } = props,
    { modello } = p.config;
  const suoi = p.indice.legami(nota);
  const legami = relazioni.flatMap((k): Mancante[] => {
    const inversa = k.startsWith("-"),
      r = modello.relazioni.find((x) => chiaveLegame(x, inversa) === k);
    // Dove può essercene una sola e c'è già, si cambia quella.
    if (!r || (!inversa && r.unico.includes(tipo.id) && suoi.some((l) => l.relazione === r && !l.inversa))) return [];
    const capi = (inversa ? r.da : r.a).filter((t) => p.config.tipo(t));
    if ((inversa ? r.da : r.a).length && !capi.length) return [];
    return [
      {
        chiave: k,
        nome: nomeDa(r, tipo.id, inversa),
        aiuto: capi.map((t) => p.config.tipo(t)!.nome).join(", "),
        fai: () => p.legami.collegaCon(nota, r, inversa),
      },
    ];
  });
  return (
    <>
      <RigaMancanti
        titolo="Da compilare"
        voci={campi.map((c) => ({ chiave: c.chiave, nome: c.etichetta, aiuto: c.aiuto, fai: () => comincia(c) }))}
      />
      <RigaMancanti titolo="Collega" voci={legami} />
    </>
  );
}
