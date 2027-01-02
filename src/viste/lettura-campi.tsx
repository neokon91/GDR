/** @file Campi della scheda in lettura: stato della modifica sul posto, singolo campo ed elenco. */
import { Platform } from "obsidian";
import { useEffect, useState } from "preact/hooks";
import {
  cheCose,
  diBase,
  eElenco,
  leggibile,
  perSezione,
  riguarda,
  senzaLink,
  type Campo,
  type Linguetta,
  type Tipo,
} from "../cuore/modello";
import { lista, testo, type Dati } from "../cuore/valori";
import { FinestraCompila } from "../finestre/compila";
import type Nucleo from "../main";
import type { Legame, Nota } from "../servizi/indice";
import { Anni, ConLink, LinkNota, prontoDentro, Prova, Quando, Segreto } from "./comuni";
import { RigheDi } from "./rivelazioni";
import { Scrive, Valore } from "./valore";
import { daChiedere } from "./voce";

export const scritto = (c: Campo, fm: Dati): boolean =>
  c.tipo === "si_no" ? fm[c.chiave] === true : leggibile(c, fm[c.chiave]) !== "";

/**
 * Indica se un campo appartiene alla parte superiore di una voce, con dati e domande, invece che agli approfondimenti.
 */
export const inAlto = (p: Nucleo, nota: Nota, tipo: Tipo, c: Campo): boolean =>
  ["genere", "in_breve", tipo.scheda.citazione, ...tipo.scheda.riga].includes(c.chiave) ||
  (!p.indice.lettere(nota) && !!tipo.voce?.domande.some((d) => d.campo === c.chiave));

/** Nelle voci l'essenziale precede il testo e il resto lo segue. */
export type Posizione = "sopra" | "sotto";
type Opzioni = {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  /** Linguetta attiva: `null` per la Panoramica, assente se la scheda non ha linguette. */
  parte?: Linguetta | null;
  dove?: Posizione;
};
export type Modifica = ReturnType<typeof useModifica>;

/** Modifica sul posto: campo aperto, salvataggio e passaggio al campo successivo. */
export function useModifica({ p, nota, tipo, parte, dove }: Opzioni) {
  const [scrive, setScrive] = useState("");
  // Aggiornamento immediato, prima della rilettura della nota.
  const [appena, setAppena] = useState<Dati>({});
  useEffect(() => setAppena({}), [nota.fm]);
  const fm: Dati = { ...nota.fm, ...appena },
    che = cheCose(tipo.campi, fm),
    path = nota.file.path;

  const salva = (c: Campo, v: unknown) => {
    setAppena((x) => ({ ...x, [c.chiave]: v }));
    void p.note.scriviCampo(nota, c, v);
    if (c.tipo === "scelta" || c.tipo === "si_no") setScrive("");
  };
  /** I campi sì/no cambiano con un clic; gli altri si aprono in modifica, su telefono e tablet in una finestra. */
  const comincia = (c: Campo) => {
    if (c.tipo === "si_no") salva(c, fm[c.chiave] !== true);
    else if (Platform.isMobile) new FinestraCompila(p, path, c.chiave).open();
    else setScrive(c.chiave);
  };

  // Campo scelto da «Aggiungi», aperto nella parte di scheda che lo contiene.
  useEffect(() => {
    const { chiede } = p.schermo,
      c = chiede?.path === path && tipo.campi.find((x) => x.chiave === chiede.chiave);
    if (!c || (dove && inAlto(p, nota, tipo, c) !== (dove === "sopra"))) return;
    p.schermo.chiede = null;
    comincia(c);
  });

  const visto = (c: Campo) => scritto(c, fm) || scrive === c.chiave;
  const abbozzo = !!dove && p.indice.stadio(nota) === "abbozzo";
  /** Un campo aperto sotto la relativa domanda non è aperto altrove, per evitare conflitti di focus. */
  const risponde = (c: Campo) =>
    abbozzo && scrive === c.chiave && !!tipo.voce?.domande.some((d) => d.campo === c.chiave);
  /** Tab passa al campo successivo, compresi quelli di base vuoti. */
  const passa = (c: Campo, verso: 1 | -1) => {
    // Tra le domande Tab passa a quella adiacente.
    if (risponde(c)) {
      const chi = tipo.voce!.domande.map((d) => d.campo);
      const libere = [...daChiedere(tipo, fm).map((d) => d.campo), c.chiave].sort(
        (a, b) => chi.indexOf(a) - chi.indexOf(b),
      );
      const fila = [...new Set(libere)];
      return setScrive(fila[fila.indexOf(c.chiave) + verso] ?? "");
    }
    const fila = [
      ...tipo.campi.filter((x) => x.chiave === "in_breve"),
      ...perSezione(tipo, tipo.campi).flatMap((x) => (!parte || parte.sezioni.includes(x.titolo) ? x.campi : [])),
    ].filter(
      (x) =>
        x === c ||
        (x.chiave !== "genere" &&
          x.tipo !== "si_no" &&
          x.tipo !== "righe" &&
          riguarda(x, che) &&
          (visto(x) || diBase(x, che) || (!!parte && x.chiave !== "in_breve"))),
    );
    const altro = fila.filter((x, i, a) => a.indexOf(x) === i);
    setScrive(altro[altro.indexOf(c) + verso]?.chiave ?? "");
  };
  const fine = (c: Campo) => setScrive((x) => (x === c.chiave ? "" : x));
  return { p, nota, tipo, fm, che, path, scrive, abbozzo, visto, salva, comincia, risponde, passa, fine };
}

/** Campo in lettura o, se aperto, in modifica. */
export function UnCampo({ m, c, classe = "" }: { m: Modifica; c: Campo; classe?: string }) {
  const { p, nota, tipo, fm, path, scrive, salva, comincia, passa, fine } = m;
  return c.tipo === "righe" ? (
    <div key={c.chiave} ref={scrive === c.chiave ? prontoDentro : null}>
      <RigheDi p={p} nota={nota} campo={c} />
    </div>
  ) : scrive === c.chiave ? (
    <Scrive
      key={c.chiave}
      p={p}
      campo={c}
      valore={fm[c.chiave]}
      salva={(v) => salva(c, v)}
      fine={() => fine(c)}
      passa={(verso) => passa(c, verso)}
    />
  ) : (
    <Valore key={c.chiave} etichetta={c.etichetta} classe={classe} modifica={() => comincia(c)}>
      {eElenco(c) ? (
        <span class="gdr-riga">
          {lista(fm[c.chiave]).map((x, i) => (
            <span key={i} class="gdr-voce-breve">
              <ConLink p={p} testo={testo(x)} da={path} />
            </span>
          ))}
        </span>
      ) : c.tipo === "si_no" ? (
        "sì"
      ) : (
        <ConLink p={p} testo={leggibile(c, fm[c.chiave])} da={path} />
      )}
      {c.chiave === "stato" && testo(fm.stato_dal) && <small> dal {testo(fm.stato_dal)}</small>}
      {c.chiave === tipo.data ? (
        <>
          {" "}
          <Quando p={p} data={testo(fm[c.chiave])} />
        </>
      ) : (
        <>
          {" "}
          <Anni p={p} nota={nota} campo={c.chiave} />
        </>
      )}
    </Valore>
  );
}

export type Collegata = { etichetta: string; suoi: Legame[] };
/** Campi in due colonne. Le note collegate usano la stessa griglia. */
export function ElencoCampi({ m, campi, note = [] }: { m: Modifica; campi: Campo[]; note?: Collegata[] }) {
  const { p, nota, path, scrive } = m;
  return (
    <dl class="gdr-letti">
      {campi.map((c) => (
        <div key={c.chiave} class={c.segreto ? "gdr-riservato" : ""}>
          {/* Un clic sull'etichetta del campo in modifica non lo chiude. */}
          <dt onMouseDown={(e) => scrive === c.chiave && e.preventDefault()}>
            {c.etichetta} {c.segreto && <Segreto />}
            {c.chiave === "conoscenze" && <Prova p={p} nota={nota} />}
          </dt>
          <dd>
            <UnCampo m={m} c={c} />
          </dd>
        </div>
      ))}
      {note.map(({ etichetta, suoi }) => (
        <div key={`nota ${etichetta}`}>
          <dt>{etichetta}</dt>
          <dd class="gdr-collegate">
            <Collegate p={p} da={path} titolo="" legami={suoi} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

const IN_ELENCO = 6;
/** Note contenute: abitanti di un luogo, membri di una fazione, con il dato più rilevante. */
export function Collegate({ p, da, titolo, legami }: { p: Nucleo; da: string; titolo: string; legami: Legame[] }) {
  const [tutte, setTutte] = useState(false);
  const visti = tutte ? legami : legami.slice(0, IN_ELENCO);
  return (
    <section>
      {titolo && (
        <h3>
          {titolo} {legami.length > 1 && <small>{legami.length}</small>}
        </h3>
      )}
      <ul>
        {visti.map((l) => {
          const { fm } = l.altra!;
          const presenta = l.motivo || testo(fm.ruolo) || testo(fm.in_breve) || testo(fm.genere);
          return (
            <li key={l.altra!.file.path} class={l.finito ? "gdr-finito" : ""}>
              <LinkNota p={p} nota={l.altra!} da={da} />
              {presenta && <small>{senzaLink(presenta)}</small>}
            </li>
          );
        })}
      </ul>
      {legami.length > visti.length && (
        <button class="gdr-lieve gdr-piccolo" onClick={() => setTutte(true)}>
          Mostra tutti
        </button>
      )}
    </section>
  );
}
