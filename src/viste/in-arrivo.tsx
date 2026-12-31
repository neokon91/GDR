/** @file Missioni attive ed eventi imminenti. */
import { leggiData, scriviData } from "../cuore/calendario";
import { prossimaVolta } from "../cuore/tempo";
import { leggibile } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { InCorso } from "./avventura";
import { LinkNota, Sezione } from "./comuni";

const VICINO = 60;
const APERTE = ["active", "open"];

const scadenza = (quanto: string) => quanto && `${quanto.endsWith(" fa") ? "scaduta" : "scade"} ${quanto}`;

/** Le missioni in ballo e quello che sta per succedere, nello stesso posto: è ciò che un DM guarda prima di giocare. */
export function InArrivo({ p }: { p: Nucleo }) {
  const missioni = p.indice
    .alTavolo("missione")
    .filter((n) => APERTE.includes(testo(n.fm.status)))
    .sort(
      (a, b) =>
        testo(a.fm.status).localeCompare(testo(b.fm.status)) || testo(a.fm.kind).localeCompare(testo(b.fm.kind)),
    );
  const oggi = p.tempo.oggi();
  const eventi = p.indice
    .nelTempo()
    .filter((n) => n.tipo !== "missione" && n.tipo !== "sessione")
    .flatMap((n) => {
      const d = leggiData(p.config.calendario, n.data);
      if (!d || oggi === null) return [];
      const giorno = prossimaVolta(p.config.calendario, d.giorno, n.anni ?? 0, oggi);
      return giorno >= oggi && giorno <= oggi + VICINO ? [{ n, giorno }] : [];
    })
    .sort((a, b) => a.giorno - b.giorno)
    .slice(0, 8);
  // Un affitto scaduto resta in vista finché non si paga.
  const conti = oggi === null ? [] : p.tempo.daPagare().filter((x) => x.giorno <= oggi + VICINO);
  const stato = p.config.tipo("missione")?.campi.find((c) => c.chiave === "status");
  return (
    <>
      {p.avventure.inCorso().length > 0 && (
        <Sezione p={p} titolo="Avventura in corso">
          <InCorso p={p} />
        </Sezione>
      )}
      {missioni.length > 0 && (
        <Sezione p={p} titolo="Missioni">
          <ul class="gdr-cronologia">
            {missioni.map((n) => (
              <li key={n.file.path}>
                <LinkNota p={p} nota={n} />
                <small>
                  {[
                    stato && leggibile(stato, n.fm.status),
                    testo(n.fm.kind) === "main" && "principale",
                    scadenza(p.tempo.quanto(testo(n.fm.entro))),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </li>
            ))}
          </ul>
        </Sezione>
      )}
      {eventi.length + conti.length > 0 && (
        <Sezione p={p} titolo="Prossime date">
          <ul class="gdr-cronologia">
            {conti.map(({ nota, detto, giorno }) => (
              <li key={nota.file.path}>
                <LinkNota p={p} nota={nota} />
                <small class={giorno <= oggi! ? "gdr-errore" : ""}>{detto}</small>
              </li>
            ))}
            {eventi.map(({ n, giorno }) => (
              <li key={n.file.path}>
                <LinkNota p={p} nota={n} />
                <small>{p.tempo.quanto(scriviData(p.config.calendario, giorno))}</small>
              </li>
            ))}
          </ul>
        </Sezione>
      )}
    </>
  );
}
