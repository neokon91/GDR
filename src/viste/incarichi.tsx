/** @file Modifica dello stato delle missioni durante la sessione. */
import { leggibile } from "../cuore/modello";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Effetto } from "./avventura";
import { Spartisci } from "./bottino";
import { LinkNota, Quando, Sezione } from "./comuni";

/** Da qui a dove può andare una missione al tavolo, e la riga che resta nella sessione. */
const MOSSE: Record<string, [stato: string, bottone: string, riga: (link: string) => string][]> = {
  active: [
    ["done", "Completata", (x) => `Missione completata: ${x}`],
    ["failed", "Fallita", (x) => `Missione fallita: ${x}`],
  ],
  done: [],
  failed: [],
};
const PRIMA: (typeof MOSSE)[string] = [["active", "Accettata", (x) => `Missione accettata: ${x}`]];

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
              // Accettata una sua missione, l'avventura è cominciata.
              const sua = p.avventure.di(nota);
              if (stato === "active" && p.avventure.daCominciare(sua)) await p.avventure.comincia(sua);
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
export function Incarichi(props: {
  p: Nucleo;
  path: string;
  inGioco: Nota[];
  note: unknown;
  annota: (t: string) => void;
}) {
  const { p, path, inGioco, note, annota } = props,
    campo = p.config.tipo("missione")?.campi.find((c) => c.chiave === "status");
  // Quella appena chiusa resta qui: se ne parla negli appunti.
  const nominate = lista(note)
    .flatMap((x) => testo(x).match(/\[\[[^\]]+\]\]/g) ?? [])
    .flatMap((l) => p.indice.nota(p.note.risolvi(l, path)?.path ?? "") ?? []);
  const missioni = [
    ...new Set([
      ...[...inGioco, ...nominate].filter((n) => n.tipo === "missione" && !n.altrui),
      ...p.indice.alTavolo("missione").filter((n) => n.fm.status === "active"),
    ]),
  ];
  if (!missioni.length) return null;
  return (
    <Sezione p={p} titolo="Missioni">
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
          {["done", "failed"].includes(testo(n.fm.status)) && (
            <Effetto
              p={p}
              nota={n}
              frase={testo(n.fm.status === "done" ? n.fm.successo : n.fm.conseguenza)}
              note={note}
              annota={annota}
            />
          )}
          {p.missioni.apre(n).map((x) => (
            <div key={x.file.path} class="gdr-riga">
              <small>Si apre</small> <LinkNota p={p} nota={x} da={path} />
              {["hidden", ""].includes(testo(x.fm.status)) && campo && (
                <button
                  class="gdr-piccolo"
                  title="La missione diventa disponibile e visibile ai giocatori"
                  onClick={() => void p.note.scriviCampo(x, campo, "open")}
                >
                  Rendi disponibile
                </button>
              )}
            </div>
          ))}
        </div>
      ))}
    </Sezione>
  );
}
