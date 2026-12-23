import type Nucleo from "../main";
import { relazioniFra } from "../cuore/modello";
import { nomeVerso } from "../servizi/legami";
import { Icona, LinkNota, useMondo } from "./comuni";

/** I legami di una nota. L'inverso non è scritto da nessuna parte: si ricava. */
export function Legami({ p, path }: { p: Nucleo; path: string }) {
  useMondo(p);
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const legami = p.indice.legami(nota),
    citate = p.indice.citate(nota),
    gruppi = [...new Set(legami.map((l) => l.etichetta))];
  return (
    <div class="gdr gdr-legami">
      <div class="gdr-testa">
        <h4>Legami</h4>
        <button onClick={() => p.legami.collega(nota)}>
          <Icona nome="link" /> Collega
        </button>
      </div>
      {!legami.length && (
        <p class="gdr-piano">
          Ancora nessuno. Cita un'altra nota nel testo con <code>[[</code> e qui ti propongo come collegarle.
        </p>
      )}
      <dl class="gdr-campi">
        {gruppi.map((g) => (
          <div key={g}>
            <dt>{g}</dt>
            <dd class="gdr-riga">
              {legami
                .filter((l) => l.etichetta === g)
                .map((l) => (
                  <span key={(l.altra?.file.path ?? l.link) + l.relazione.id} class="gdr-pastiglia">
                    {l.altra ? (
                      <LinkNota p={p} nota={l.altra} da={path} />
                    ) : (
                      <button class="gdr-lieve" onClick={() => p.finestraCrea(l.link)}>
                        {l.link} (da scrivere)
                      </button>
                    )}
                    <button
                      class="gdr-x clickable-icon"
                      aria-label={`Scollega ${l.altra?.nome ?? l.link}`}
                      onClick={() => void p.legami.scollega(l)}
                    >
                      <Icona nome="x" />
                    </button>
                  </span>
                ))}
            </dd>
          </div>
        ))}
      </dl>
      {citate.length > 0 && (
        <div class="gdr-citate">
          <p class="gdr-piano">Citati nel testo. Che rapporto c'è?</p>
          {citate.map((c) => (
            <div key={c.file.path} class="gdr-riga">
              <LinkNota p={p} nota={c} da={path} />
              {relazioniFra(p.config.modello, nota.tipo, c.tipo).map((r) => (
                <button
                  key={r.relazione.id + r.inversa}
                  class="gdr-piccolo"
                  onClick={() => void p.legami.lega(nota, c, r)}
                >
                  {nomeVerso(r)}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
