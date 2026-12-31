/** @file Assegnazione delle ricompense a fine sessione. */
import { useEffect, useState } from "preact/hooks";
import { conMigliaia } from "../cuore/cassa";
import { lista, numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Guadagni } from "../servizi/chiusure";
import type { Nota } from "../servizi/indice";
import { Bottino, Spartisci } from "./bottino";
import { Icona, LinkNota, Sezione, useMondo } from "./comuni";
import { PossonoSalire } from "./livello";

/** Chiudendo: esperienza, monete e punti guadagnati stasera, tutti insieme; poi gli oggetti che non sono di nessuno. */
export function NelleSchede({ p, nota, dati }: { p: Nucleo; nota: Nota; dati: Dati }) {
  const giro = useMondo(p),
    gruppo = p.indice.gruppo();
  const [g, setG] = useState<Guadagni | null>(null),
    // Finché non si tocca niente, lo dicono i «Giocatori presenti» qui sopra.
    [scelti, setScelti] = useState<string[] | null>(null),
    [altri, setAltri] = useState(""),
    [via, setVia] = useState(false);
  useEffect(() => {
    let vivo = true;
    void p.chiusure.guadagni(nota, dati).then((x) => vivo && setG(x));
    return () => void (vivo = false);
  }, [giro, dati]);
  if (!g || !gruppo.length) return null;
  const chi = scelti ? gruppo.filter((n) => scelti.includes(n.file.path)) : p.chiusure.presenti(nota),
    conta = p.chiusure.conta(),
    inPiu = Math.max(0, Math.floor(numero(altri) ?? 0)),
    pe = conta ? p.chiusure.aTesta(g, chi.length, inPiu) : 0,
    dato = lista(dati.dato).map(testo).filter(Boolean);
  const qualcosa = pe > 0 || g.monete.length + g.punti.length > 0;
  // Un gioco senza punti esperienza, e niente da dare: la sezione non serve.
  if (!conta && !qualcosa && !dato.length && !g.oggetti.length) return null;
  return (
    <Sezione p={p} titolo="Ricompense della sessione">
      {g.pe.map((x) => (
        <p key={x.nota.file.path}>
          <LinkNota p={p} nota={x.nota} da={nota.file.path} /> {conMigliaia(x.quanti)} PE
          {x.aTesta ? " a testa" : chi.length > 1 && `, ${conMigliaia(Math.floor(x.quanti / chi.length))} a testa`}
        </p>
      ))}
      {g.ignoti.map((x) => (
        <p key={x.nota.file.path} class="gdr-piano">
          <LinkNota p={p} nota={x.nota} da={nota.file.path} /> Esperienza non calcolata per {x.chi.join(", ")}: grado di
          sfida assente.
        </p>
      ))}
      {g.monete.map((x) => (
        <p key={x.nota.file.path + x.somma.che}>
          <LinkNota p={p} nota={x.nota} da={nota.file.path} /> {conMigliaia(x.somma.quante)} {x.somma.che} nella cassa
          del gruppo
        </p>
      ))}
      {g.punti.map((x) => (
        <p key={x.regola.id}>
          {x.regola.nome}: {x.quanti} {x.traccia.nome.toLowerCase()}{" "}
          {x.traccia.del === "gruppo" ? "al gruppo" : "a testa"}
        </p>
      ))}
      {conta && (
        <label class="gdr-riga">
          Altri PE a testa
          <input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="0"
            value={altri}
            onInput={(e) => setAltri(e.currentTarget.value)}
          />
        </label>
      )}
      {qualcosa && (
        <>
          {gruppo.length > 1 && (pe > 0 || g.punti.some((x) => x.traccia.del === "giocante")) && (
            <div class="gdr-riga">
              <span class="gdr-piano">C'erano</span>
              {gruppo.map((n) => (
                <label key={n.file.path}>
                  <input
                    type="checkbox"
                    checked={chi.includes(n)}
                    onChange={(e) =>
                      setScelti(
                        gruppo
                          .filter((x) => (x === n ? e.currentTarget.checked : chi.includes(x)))
                          .map((x) => x.file.path),
                      )
                    }
                  />{" "}
                  {n.nome}
                </label>
              ))}
            </div>
          )}
          <button
            class="mod-cta gdr-inizio"
            disabled={via || !chi.length}
            onClick={() => {
              setVia(true);
              void p.chiusure
                .scrivi(nota, g, chi, inPiu)
                .then(() => setAltri(""))
                .finally(() => setVia(false));
            }}
          >
            <Icona nome="check-check" /> Scrivi nelle schede{pe > 0 && `: ${conMigliaia(pe)} PE a testa`}
          </button>
        </>
      )}
      {dato.length > 0 && <p class="gdr-piano">Già scritto: {dato.join("; ")}.</p>}
      <PossonoSalire p={p} chi={gruppo} />
      {g.oggetti.map((x) =>
        x.nota.tipo === "scontro" ? (
          <Bottino key={x.nota.file.path} p={p} scontro={x.nota} nemici={x.nemici} resta />
        ) : (
          <Spartisci key={x.nota.file.path} p={p} da={x.nota} scritto={x.scritto} motivo="ricompensa" resta />
        ),
      )}
    </Sezione>
  );
}
