// CHI C'È: le persone che i giocatori hanno davanti, senza lasciare la sessione per andarne a cercare la nota.
import { useState } from "preact/hooks";
import { leggibile } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Aggiungi, ConLink, LinkNota, Segreto, Sezione } from "./comuni";
import { Volto } from "./volto";
import { Ricordi } from "./ricordi";
import { Farebbe, PannelloTrattativa, Pensa } from "./incontro";

/** Quello che serve per dargli voce: com'è, che cosa vuole, che cosa sa. */
const RITRATTO = ["aspetto", "modi", "frase", "istinto", "vuole", "teme", "sa", "convince", "irrita", "limite"];

export function Presenti({ p, path, persone, prendi }: PropsPresenti) {
  // Scrivere nella sessione la ridisegna: chi era aperto resta aperto.
  const chiave = `${path}#presenti`;
  const [chi, setChi] = useState(p.schermo.linguette.get(chiave) ?? "");
  if (!persone.length) return null;
  const apri = (n: string) => {
    p.schermo.linguette.set(chiave, n);
    setChi(n);
  };
  const nota = persone.find((n) => n.file.path === chi);
  return (
    <Sezione p={p} titolo="Personaggi in scena">
      <div class="gdr-riga">
        {persone.map((n) => (
          <button
            key={n.file.path}
            class="gdr-piccolo"
            aria-pressed={n === nota}
            onClick={() => apri(n === nota ? "" : n.file.path)}
          >
            <Volto p={p} nota={n} /> {n.nome}
          </button>
        ))}
      </div>
      {nota && <Persona key={nota.file.path} p={p} path={path} nota={nota} prendi={prendi} />}
    </Sezione>
  );
}
type PropsPresenti = { p: Nucleo; path: string; persone: Nota[]; prendi: (riga: string) => void };

function Persona({ p, path, nota, prendi }: Omit<PropsPresenti, "persone"> & { nota: Nota }) {
  const campi = p.config.tipo(nota.tipo)?.campi ?? [];
  const scritti = RITRATTO.flatMap((k) => {
    const c = campi.find((c) => c.chiave === k),
      t = c ? leggibile(c, nota.fm[k]) : "";
    return c && t ? [{ c, t }] : [];
  });
  return (
    <section class="gdr-persona">
      <p>
        <LinkNota p={p} nota={nota} da={path} /> <span>{testo(nota.fm.in_breve)}</span>
      </p>
      <Pensa p={p} nota={nota} />
      {scritti.length > 0 && (
        <dl class="gdr-letti">
          {scritti.map(({ c, t }) => (
            <div key={c.chiave}>
              <dt>
                {c.etichetta} {c.segreto && <Segreto />}
              </dt>
              <dd>
                <ConLink p={p} testo={t} da={nota.file.path} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <Ricordi p={p} nota={nota} titolo="L'ultima volta" tranne={path} quante={1} />
      <Farebbe p={p} nota={nota} />
      <PannelloTrattativa p={p} nota={nota} subito letto />
      <Aggiungi
        p={p}
        id={`${path}#${nota.file.path}`}
        etichetta={`Aggiungi un'annotazione su ${nota.nome}`}
        fatto={(t) => prendi(`[[${nota.nome}]]: ${t}`)}
      />
    </section>
  );
}
