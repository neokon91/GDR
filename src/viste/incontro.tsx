// L'INCONTRO CON QUALCUNO: come guarda il gruppo, che cosa farebbe, e come si tratta con lui.
import { FinestraCarattere } from "../finestre/creazione";
import { useState } from "preact/hooks";
import { farebbe } from "../cuore/assi";
import { senzaLink } from "../cuore/modello";
import { SCALA } from "../cuore/reputazione";
import { influenza } from "../cuore/sfida";
import { argomenta, comincia, esito, finita, type Argomento, type Trattativa } from "../cuore/trattativa";
import { lista, numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import type { Proposta } from "../servizi/reputazione";
import { ConLink, Icona, LinkNota, pronta, Segreto } from "./comuni";

/** Da chi prende l'opinione che ha, se non è sua. */
export function Pensa({ p, nota }: { p: Nucleo; nota: Nota }) {
  const a = p.reputazione.di(nota);
  if (!a.valore) return null;
  return (
    <p>
      <b>{a.valore.charAt(0).toUpperCase() + a.valore.slice(1)}</b>
      {a.da && (
        <small>
          {" "}
          perché {a.come} <LinkNota p={p} nota={a.da} da={nota.file.path} />
        </small>
      )}
    </p>
  );
}

/** Quello che è successo fra il gruppo e questa nota: sta nella campagna, o nella nota se il mondo non ne ha. */
function passato(p: Nucleo, nota: Nota): string[] {
  const c = p.campagne.attiva(),
    di = c?.file ?? nota.file;
  return lista((c ?? nota).fm.storico)
    .map(testo)
    .filter((r) => {
      if (!/\bda \S+ a \S+/.test(r)) return false;
      return !c || (r.match(/\[\[[^\]]+\]\]/g) ?? []).some((l) => p.note.risolvi(l, di.path) === nota.file);
    })
    .map((r) => (c ? r.replace(/\[\[[^\]]+\]\] /, "") : r));
}

/** La reputazione in una fazione, in un posto o fra un popolo: sale e scende per una ragione, e può trascinare altri. */
export function Reputazione({ p, nota }: { p: Nucleo; nota: Nota }) {
  const [verso, setVerso] = useState<1 | -1 | 0>(0),
    [perche, setPerche] = useState(""),
    [onde, setOnde] = useState<Proposta[]>([]);
  if (nota.tipo === "luogo" && !["regione", "insediamento", "quartiere"].includes(testo(nota.fm.genere))) return null;
  const suo = testo(nota.fm.verso_di_voi) || "neutrale",
    i = SCALA.indexOf(suo as (typeof SCALA)[number]),
    storia = passato(p, nota).reverse();
  const conferma = () => {
    if (!verso) return;
    // Le onde si guardano prima di cambiare: dopo, i membri hanno già l'opinione nuova.
    setOnde(p.reputazione.onde(nota, verso));
    void p.reputazione.muovi(nota, verso, perche.trim());
    setVerso(0);
  };
  return (
    <section class="gdr-meccanica">
      <h3>
        Reputazione del gruppo <Segreto />
      </h3>
      <Pensa p={p} nota={nota} />
      {!testo(nota.fm.verso_di_voi) && !p.reputazione.di(nota).valore && (
        <p class="gdr-piano">Ancora nessuna: chi ne fa parte vi tratta da sconosciuti.</p>
      )}
      <div class="gdr-riga">
        <button class="gdr-piccolo" aria-pressed={verso === 1} disabled={i === 4} onClick={() => setVerso(1)}>
          <Icona nome="trending-up" /> Migliora
        </button>
        <button class="gdr-piccolo" aria-pressed={verso === -1} disabled={i === 0} onClick={() => setVerso(-1)}>
          <Icona nome="trending-down" /> Peggiora
        </button>
      </div>
      {verso !== 0 && (
        <form
          class="gdr-riga"
          onSubmit={(e) => {
            e.preventDefault();
            conferma();
            setPerche("");
          }}
        >
          <input
            ref={pronta}
            type="text"
            aria-label="Che cosa avete fatto"
            placeholder="Che cosa avete fatto? Es. avete salvato il molo"
            value={perche}
            onInput={(e) => setPerche(e.currentTarget.value)}
          />
          <button type="submit" class="mod-cta">
            Da {suo} a {SCALA[i + verso]}
          </button>
        </form>
      )}
      {onde.map((o) => (
        <div key={o.nota.file.path} class="gdr-proposta">
          <div>
            <LinkNota p={p} nota={o.nota} da={nota.file.path} /> <small>{o.perche}</small>
            <p>
              Potrebbe passare da {o.da} a {o.a}.
            </p>
          </div>
          <span class="gdr-riga">
            <button
              class="gdr-piccolo"
              onClick={() => {
                void p.reputazione.cambia(o.nota, o.a, `${o.perche}`);
                setOnde(onde.filter((x) => x !== o));
              }}
            >
              Sì
            </button>
            <button class="gdr-lieve gdr-piccolo" onClick={() => setOnde(onde.filter((x) => x !== o))}>
              No
            </button>
          </span>
        </div>
      ))}
      {storia.length > 0 && (
        <details>
          <summary>Che cosa è successo ({storia.length})</summary>
          <ul>
            {storia.map((r, k) => (
              <li key={k}>
                <ConLink p={p} testo={r} da={nota.file.path} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** «Che cosa farebbe?»: un dado su uno dei suoi assi, quando nemmeno chi conduce lo sa. */
export function Farebbe({ p, nota }: { p: Nucleo; nota: Nota }) {
  const assi = (p.config.tipo(nota.tipo)?.campi ?? []).flatMap((c) => {
    const v = numero(nota.fm[c.chiave]);
    return c.asse && c.poli.length === 2 && v ? [{ c, v }] : [];
  });
  if (!assi.length) return null;
  return (
    <div class="gdr-riga">
      <span class="gdr-piano">Che cosa farebbe?</span>
      {assi.map(({ c, v }) => (
        <button
          key={c.chiave}
          class="gdr-piccolo"
          title={`Con ${v} o meno su 1d6: ${c.poli[1]!.toLowerCase()}`}
          onClick={() => p.dadi.giudica("1d6", nota.nome, (n) => farebbe(c, v, n).toLowerCase())}
        >
          <Icona nome="dices" /> {c.poli.join(" o ").toLowerCase()}
        </button>
      ))}
    </div>
  );
}
export function Carattere({ p, nota }: { p: Nucleo; nota: Nota }) {
  return (
    <>
      <button
        class="gdr-piccolo gdr-inizio"
        title="Paure, credenze, difetti: a caso, da tenere o cambiare"
        onClick={() => new FinestraCarattere(p, nota).open()}
      >
        <Icona nome="dices" /> Carattere a caso
      </button>
      {nota.fm.genere !== "giocante" && <Farebbe p={p} nota={nota} />}
    </>
  );
}

const aperte = new Map<string, Trattativa>();
const DICE = [
  ["convince", "Si convince con"],
  ["irrita", "Si irrita con"],
  ["vuole", "Vuole"],
  ["teme", "Teme"],
  ["limite", "Non farà mai"],
  ["offre", "Può dare"],
  ["chiede", "Chiede"],
] as const;
const Pallini = ({ nome, n }: { nome: string; n: number }) => (
  <span class="gdr-pallini" role="img" aria-label={`${nome}: ${n} su 5`}>
    {nome}{" "}
    {[1, 2, 3, 4, 5].map((i) => (
      <i key={i} class={i <= n ? "gdr-pieno" : ""} />
    ))}
  </span>
);
/** Una trattativa resta aperta finché Obsidian è acceso; quello che ne esce va nelle note della sessione. */
type PropsTrattativa = {
  p: Nucleo;
  nota: Nota;
  subito?: boolean;
  /** Chi la mostra ha già scritto sopra che cosa vuole e che cosa lo irrita. */
  letto?: boolean;
};
export function PannelloTrattativa({ p, nota, subito, letto }: PropsTrattativa) {
  const path = nota.file.path;
  const [t, setT] = useState(aperte.get(path) ?? null);
  if (nota.fm.genere === "giocante" || (nota.tipo === "creatura" && nota.fm.unica !== true)) return null;
  const metti = (x: Trattativa | null) => {
    if (x) aperte.set(path, x);
    else aperte.delete(path);
    setT(x);
  };
  const pensa = p.reputazione.di(nota).valore;
  const parti = (
    <button
      class={subito ? "gdr-piccolo" : "gdr-lieve gdr-piccolo gdr-inizio"}
      onClick={() => metti(comincia(pensa, numero(nota.fm.fiducia)))}
    >
      <Icona nome="handshake" /> Comincia una trattativa
    </button>
  );
  if (!t) return parti;
  const m = p.config.modulo,
    prova = m && influenza(m.regole, p.qui.numeri(nota), pensa);
  const fai = (a: Argomento) => metti(argomenta(t, a));
  const chiusa = finita(t);
  const annota = () => {
    const s = p.indice.ultimaSessione();
    if (s) void p.sessioni.annota(s, `Trattativa con [[${nota.nome}]]: ${esito(t)}.`);
    metti(null);
  };
  return (
    <section class="gdr-meccanica gdr-trattativa">
      <h3>
        Trattativa con {nota.nome} <Segreto />
      </h3>
      <div class="gdr-riga">
        <Pallini nome="Interesse" n={t.interesse} />
        <Pallini nome="Pazienza" n={t.pazienza} />
      </div>
      {!chiusa && (
        <>
          <dl class="gdr-letti" hidden={letto}>
            {DICE.filter(([k]) => testo(nota.fm[k])).map(([k, nome]) => (
              <div key={k}>
                <dt>{nome}</dt>
                <dd>{senzaLink(testo(nota.fm[k]))}</dd>
              </div>
            ))}
          </dl>
          <div class="gdr-riga">
            <button class="gdr-piccolo" onClick={() => fai("tocca")}>
              Argomento efficace
            </button>
            <button class="gdr-piccolo" onClick={() => fai("riesce")}>
              Prova riuscita
            </button>
            <button class="gdr-piccolo" onClick={() => fai("fallisce")}>
              Prova fallita
            </button>
            <button class="gdr-piccolo" onClick={() => fai("irrita")}>
              Argomento sbagliato
            </button>
          </div>
          {prova && (
            <p class="gdr-piano">
              {m!.nome}: CD {prova.cd}
              {prova.nota && `, ${prova.nota}`}. {prova.prove}. Il punto giusto non chiede una prova. Quello che non
              farebbe mai non si ottiene con nessuna prova.
            </p>
          )}
        </>
      )}
      <p>
        {chiusa ? "Finisce così: " : "Se si chiude ora: "}
        <b>{esito(t)}</b>.
      </p>
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={annota}>
          {p.indice.ultimaSessione() ? "Concludi e annota nella sessione" : "Chiudi"}
        </button>
        <button class="gdr-lieve gdr-piccolo" onClick={() => metti(null)}>
          Annulla la trattativa
        </button>
      </div>
    </section>
  );
}
