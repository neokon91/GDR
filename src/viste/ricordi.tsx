// AL TAVOLO: che cosa è successo con questa nota nelle sessioni. Si legge dagli appunti, non si riporta a mano.
import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import type { Ricordo } from "../servizi/sessioni";
import { ConLink, LinkNota, useMondo } from "./comuni";

type PropsRicordi = { p: Nucleo; nota: Nota; titolo: string; tranne?: string; quante?: number };

export function Ricordi({ p, nota, titolo, tranne = "", quante = Infinity }: PropsRicordi) {
  const giro = useMondo(p);
  const [tutti, setTutti] = useState<Ricordo[]>([]);
  useEffect(() => {
    let vivo = true;
    void p.sessioni.ricordi(nota, tranne).then((x) => vivo && setTutti(x));
    return () => {
      vivo = false;
    };
  }, [nota.file.path, tranne, giro]);
  if (!tutti.length) return null;
  return (
    <section class="gdr-ricordi">
      <h3>{titolo}</h3>
      {tutti.slice(0, quante).map(({ sessione, righe }) => (
        <div key={sessione.file.path}>
          <LinkNota p={p} nota={sessione} da={nota.file.path} />
          <ul>
            {righe.map((r, i) => (
              <li key={i}>
                <ConLink p={p} testo={r} da={sessione.file.path} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
