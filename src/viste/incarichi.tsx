import { leggibile } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Spartisci } from "./bottino";
import { LinkNota, Quando, Sezione } from "./comuni";

/** Da qui a dove può andare una missione al tavolo, e la riga che resta nella sessione. */
const MOSSE: Record<string, [stato: string, bottone: string, riga: (link: string) => string][]> = {
  active: [
    ["done", "Completata", (x) => `Completano la missione ${x}`],
    ["failed", "Fallita", (x) => `La missione ${x} è fallita`],
  ],
  done: [],
  failed: [],
};
const PRIMA: (typeof MOSSE)[string] = [["active", "La accettano", (x) => `Accettano la missione ${x}`]];

/** Lo stato di una missione cambia mentre si gioca: un clic, senza aprirne la nota. */
export function StatoMissione({ p, nota, annota }: { p: Nucleo; nota: Nota; annota: (t: string) => void }) {
  const campo = p.config.tipo("missione")?.campi.find((c) => c.chiave === "status"),
    ora = testo(nota.fm.status);
  if (!campo) return null;
  const mosse = MOSSE[ora] ?? PRIMA;
  return mosse.length ? (
    <>
      {mosse.map(([stato, bottone, riga]) => (
        <button
          key={stato}
          class="gdr-piccolo"
          aria-label={`${nota.nome}: ${bottone}`}
          onClick={() =>
            void p.annulla.insieme(async () => {
              await p.note.scriviCampo(nota, campo, stato);
              annota(riga(`[[${nota.nome}]]`));
            })
          }
        >
          {bottone}
        </button>
      ))}
    </>
  ) : (
    <small>{leggibile(campo, ora)}</small>
  );
}

/** Le missioni di questa sessione e quelle già accettate. */
export function Incarichi(props: { p: Nucleo; path: string; inGioco: Nota[]; annota: (t: string) => void }) {
  const { p, path, inGioco, annota } = props;
  const missioni = [
    ...new Set([
      ...inGioco.filter((n) => n.tipo === "missione"),
      ...p.indice.alTavolo("missione").filter((n) => n.fm.status === "active"),
    ]),
  ];
  if (!missioni.length) return null;
  return (
    <Sezione titolo="Missioni">
      {missioni.map((n) => (
        <div key={n.file.path} class="gdr-fila">
          <div class="gdr-riga">
            <LinkNota p={p} nota={n} da={path} />
            {n.fm.status === "active" && p.tempo.riconosce(testo(n.fm.entro)) && (
              <span>
                <small>{p.tempo.passata(testo(n.fm.entro)) ? "scaduta" : "scade"}</small>{" "}
                <Quando p={p} data={testo(n.fm.entro)} />
              </span>
            )}
            <StatoMissione p={p} nota={n} annota={annota} />
          </div>
          {n.fm.status === "done" && testo(n.fm.rewards) && (
            <div class="gdr-bottino">
              <Spartisci p={p} da={n} scritto={testo(n.fm.rewards)} motivo="ricompensa" />
            </div>
          )}
        </div>
      ))}
    </Sezione>
  );
}
