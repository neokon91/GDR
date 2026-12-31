// LA VOCE: la pagina di un'enciclopedia. Sopra l'essenziale, in mezzo il testo di chi scrive, sotto tutto il resto.
import { RigaMancanti } from "./manca";
import { useLayoutEffect, useRef, useState, useEffect } from "preact/hooks";
import type { ComponentChildren } from "preact";
import {
  aElenco,
  eElenco,
  cheCose,
  leggibile,
  perSezione,
  riguarda,
  type Campo,
  type Domanda,
  type Partenza,
  type Tipo,
  senzaLink,
} from "../cuore/modello";
import { testo, type Dati } from "../cuore/valori";
import { ScegliAzione, type Azione } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, ConLink } from "./comuni";
import { sottoCampo } from "./campi";
import { useLink } from "./link";

/** Quante domande alla volta: di più sono un modulo. Una nota già avviata ne porta una sola. */
const IDEE = 3;
const ALLA_VOLTA = 3;
const avviata = (tipo: Tipo, fm: Dati) =>
  tipo.campi.some(
    (c) => !["genere", "in_breve"].includes(c.chiave) && !(c.chiave in tipo.nasce) && leggibile(c, fm[c.chiave]),
  );

/** Come si chiede il genere: è la prima domanda, le altre dipendono da quello. */
const chiedeGenere = (c: Campo) => (c.etichetta === "Tipo" ? "Che cos'è?" : c.etichetta);
/** La prossima domanda di una nota: la stessa che si trova aprendola. */
export function prossimaDomanda(tipo: Tipo, fm: Dati): string {
  const genere = tipo.campi.find((c) => c.chiave === "genere");
  if (genere && !testo(fm.genere)) return chiedeGenere(genere);
  return daChiedere(tipo, fm)[0]?.domanda ?? "Scrivi il testo";
}
/** Le domande che riguardano questa nota e non hanno ancora risposta. */
export function daChiedere(tipo: Tipo, fm: Dati): (Domanda & { c: Campo })[] {
  const che = cheCose(tipo.campi, fm);
  return (tipo.voce?.domande ?? []).flatMap((d) => {
    const c = tipo.campi.find((c) => c.chiave === d.campo);
    return c && riguarda(c, che) && !leggibile(c, fm[c.chiave]) ? [{ ...d, c }] : [];
  });
}

/** Qualche risposta da cui partire, coerente col profilo della nota: un clic la scrive nel campo. */
export function Idee(props: { p: Nucleo; nota: Nota; tipo: Tipo; c: Campo; fatto: () => void }) {
  const { p, nota, tipo, c, fatto } = props;
  const [voci, setVoci] = useState<string[] | null>(null);
  const ispira = () => void p.carattere.alcune(tipo.id, c.chiave, IDEE, nota.fm).then(setVoci);
  useEffect(ispira, [c.chiave]);
  // I bottoni compaiono tutti insieme: se «Altri» arrivasse prima, le proposte lo sposterebbero da sotto il dito.
  if (!voci) return null;
  return (
    <div class="gdr-idee">
      {voci.map((v) => (
        <button key={v} onClick={() => (fatto(), void p.note.scriviCampo(nota, c, eElenco(c) ? aElenco(c, v) : v))}>
          {senzaLink(v)}
        </button>
      ))}
      <button class="gdr-lieve gdr-piccolo" onClick={ispira}>
        <Icona nome="refresh-cw" /> Altri
      </button>
      <button
        class="gdr-lieve gdr-piccolo"
        title="Le voci diventano una tabella del vault, da modificare"
        onClick={() => void p.carattere.personalizza(c.chiave, tipo.id)}
      >
        <Icona nome="list-plus" /> Personalizza l'elenco
      </button>
    </div>
  );
}

/** Prima che cos'è, poi qualche domanda. Rispondere ne fa comparire un'altra; si può anche solo scrivere il testo. */
export function Domande(props: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  fm: Dati;
  senzaTesto: boolean;
  scrive: string;
  pezzo: (c: Campo) => ComponentChildren;
  comincia: (c: Campo) => void;
}) {
  const { p, nota, tipo, fm, senzaTesto, scrive, pezzo, comincia } = props;
  const [idee, setIdee] = useState("");
  const genere = tipo.campi.find((c) => c.chiave === "genere");
  const racconta = senzaTesto && (
    <button class="gdr-piccolo gdr-inizio" onClick={() => p.note.cursoreNelTesto()}>
      <Icona nome="pen-line" /> Scrivi il testo
    </button>
  );
  if (genere && !testo(fm.genere))
    return (
      <section class="gdr-domande">
        <h3>{chiedeGenere(genere)}</h3>
        <div class="gdr-generi">
          {tipo.generi.map((g) => (
            <button key={g.nome} class="gdr-lieve" onClick={() => void p.note.scriviCampo(nota, genere, g.nome)}>
              <b>{g.nome}</b>
              {g.descrizione && <small>{g.descrizione}</small>}
            </button>
          ))}
        </div>
        {racconta}
      </section>
    );
  const visibili = daChiedere(tipo, fm);
  // Quella che si sta scrivendo resta dov'è, anche se ormai ha una risposta.
  const aperta = tipo.voce?.domande.find((d) => d.campo === scrive);
  const cAperta = tipo.campi.find((c) => c.chiave === scrive);
  if (aperta && cAperta && !visibili.some((x) => x.campo === scrive)) visibili.unshift({ ...aperta, c: cAperta });
  if (!visibili.length && !senzaTesto) return null;
  return (
    <section class="gdr-domande">
      {visibili.slice(0, senzaTesto && !avviata(tipo, fm) ? ALLA_VOLTA : 1).map(({ domanda, c }) => (
        <div key={c.chiave}>
          {scrive === c.chiave ? (
            <>
              <h3>{domanda}</h3>
              {pezzo(c)}
            </>
          ) : (
            <div class="gdr-domanda">
              <button class="gdr-lieve" onClick={() => comincia(c)}>
                {domanda}
              </button>
              {p.carattere.ha(tipo.id, c.chiave) && (
                <button
                  class="clickable-icon"
                  aria-expanded={idee === c.chiave}
                  aria-label={`Suggerimenti: ${domanda}`}
                  onClick={() => setIdee(idee === c.chiave ? "" : c.chiave)}
                >
                  <Icona nome="lightbulb" />
                </button>
              )}
            </div>
          )}
          {idee === c.chiave && scrive !== c.chiave && (
            <Idee p={p} nota={nota} tipo={tipo} c={c} fatto={() => setIdee("")} />
          )}
        </div>
      ))}
      {racconta}
    </section>
  );
}

/**
 * Tutto quello che una nota può avere, dietro un pulsante solo: note da creare o collegare, campi, immagini, orologi.
 * Accanto, le poche cose che le mancano adesso.
 */
export function AggiungiQui(props: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  /** I campi ancora vuoti che la riguardano, e quali proporre. */
  campi?: Campo[];
  mancano?: Campo[];
  altro?: Azione[];
  scrivi?: (c: Campo) => void;
  soloCampi?: boolean;
  /** «pulsante»: solo «Aggiungi», che cerca fra tutto. «proposte»: solo ciò che manca, per nome. */
  mostra?: "pulsante" | "proposte";
}) {
  const { p, nota, tipo, campi = [], mancano = [], altro = [], scrivi, soloCampi, mostra } = props;
  const [che, setChe] = useState<Partenza | null>(null),
    [fatte, setFatte] = useState<Nota[]>([]),
    casa = useRef<HTMLElement>(null);
  const partenze = soloCampi
    ? []
    : tipo.aggiungi.filter((x) => p.config.tipo(x.tipo) && (!x.per.length || x.per.includes(testo(nota.fm.genere))));
  if (!partenze.length && !campi.length && !altro.length) return null;
  const legami = p.indice.legami(nota),
    ce = (x: Partenza) =>
      legami.some((l) => l.relazione.id === x.relazione && l.inversa === x.inversa && l.altra?.tipo === x.tipo);
  const spicca = altro.filter((x) => x.spicca).slice(0, 1);
  const comincia = (x: Partenza) => {
    // Già aperto: chi lo sceglie di nuovo vuole aggiungerne un'altra, e si rimette a scrivere.
    if (che?.nome === x.nome) casa.current?.querySelector("input")?.focus();
    else setChe(x);
  };
  const tutto = () =>
    new ScegliAzione(
      p.app,
      [
        ...partenze.map((x) => {
          const t = p.config.tipo(x.tipo)!;
          return {
            icona: t.icona,
            titolo: x.nome,
            sotto: `Crea o collega: ${t.nome.toLowerCase()}`,
            fai: () => comincia(x),
          };
        }),
        ...perSezione(tipo, campi)
          .flatMap((x) => x.campi)
          .map((c) => ({
            icona: "pencil-line",
            titolo: c.etichetta,
            sotto: sottoCampo(tipo, c),
            fai: () => scrivi?.(c),
          })),
        ...altro,
      ],
      "Cerca che cosa aggiungere",
    ).open();
  return (
    <section class="gdr-aggiungi-qui" ref={casa}>
      {mostra !== "proposte" && (
        <div class="gdr-riga">
          <button class="gdr-piccolo gdr-tutto" title="Cerca fra tutto ciò che la nota può contenere" onClick={tutto}>
            <Icona nome="plus" /> Aggiungi
          </button>
          {spicca.map((x) => (
            <button key={x.titolo} class="gdr-lieve gdr-piccolo" title={x.sotto} onClick={x.fai}>
              <Icona nome={x.icona ?? "sparkles"} /> {x.titolo}
            </button>
          ))}
        </div>
      )}
      {mostra !== "pulsante" && (
        <>
          <RigaMancanti
            titolo="Da compilare"
            voci={mancano.map((c) => ({
              chiave: c.chiave,
              nome: c.etichetta,
              aiuto: c.aiuto,
              fai: () => scrivi?.(c),
            }))}
          />
          <RigaMancanti
            titolo="Crea o collega"
            voci={partenze
              // Quella appena usata resta dov'è: di missioni o abitanti se ne aggiunge spesso più di uno.
              .filter((x) => !ce(x) || x.nome === che?.nome || fatte.some((n) => n.tipo === x.tipo))
              .map((x) => ({
                chiave: x.nome,
                nome: x.nome,
                aiuto: p.config.tipo(x.tipo)!.nome,
                fai: () => comincia(x),
              }))}
          />
        </>
      )}
      {che && (
        <Nuova
          key={che.nome}
          p={p}
          che={che}
          crea={async (nome, frase) => {
            const n = await p.legami.nasce(nota, che, nome, frase);
            if (n) setFatte((x) => [n, ...x.filter((y) => y.file !== n.file)]);
          }}
          chiudi={() => setChe(null)}
        />
      )}
      {fatte.length > 0 && (
        <p class="gdr-riga">
          <span class="gdr-piano">Appena aggiunte:</span>
          {fatte.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} da={nota.file.path} />
          ))}
        </p>
      )}
    </section>
  );
}
function Nuova(props: {
  p: Nucleo;
  che: Partenza;
  crea: (nome: string, frase: string) => Promise<void>;
  chiudi: () => void;
}) {
  const [nome, setNome] = useState(""),
    [frase, setFrase] = useState(""),
    r = useRef<HTMLInputElement>(null),
    f = useRef<HTMLInputElement>(null);
  useLink(props.p, f);
  useLayoutEffect(() => r.current?.focus(), []);
  const gia = props.p.indice
    .cerca(nome, new Set([props.che.tipo]))
    .filter(() => nome.trim().length > 1)
    .slice(0, 4);
  // «Tullia» è Tullia Ferro, se è l'unica: con Invio si collega lei, e un'altra Tullia bisogna chiederla.
  const lei = props.p.indice.intesa(nome, new Set([props.che.tipo]));
  const manda = (che: string) => {
    // Si svuota subito: mentre la nota nasce si può già scrivere la prossima.
    setNome("");
    setFrase("");
    r.current?.focus();
    void props.crea(che, frase.trim());
  };
  return (
    <form
      class="gdr-nuova"
      onSubmit={(e) => {
        e.preventDefault();
        if (nome.trim()) manda(lei?.nome ?? nome.trim());
      }}
      onKeyDown={(e) => e.key === "Escape" && props.chiudi()}
    >
      <input
        ref={r}
        type="text"
        aria-label={`${props.che.nome}: nome`}
        placeholder="Nome"
        value={nome}
        onInput={(e) => setNome(e.currentTarget.value)}
      />
      <input
        ref={f}
        type="text"
        aria-label={`${props.che.nome}: una frase`}
        placeholder="Frase di presentazione, facoltativa"
        value={frase}
        onInput={(e) => setFrase(e.currentTarget.value)}
      />
      <button type="submit" disabled={!nome.trim()}>
        {lei ? `Collega ${lei.nome}` : "Aggiungi"}
      </button>
      <button type="button" class="gdr-x clickable-icon" aria-label="Chiudi" onClick={props.chiudi}>
        <Icona nome="x" />
      </button>
      {lei && lei.nome.toLowerCase() !== nome.trim().toLowerCase() && (
        <button type="button" class="gdr-lieve gdr-piccolo" onClick={() => manda(nome.trim())}>
          <Icona nome="plus" /> Crea «{nome.trim()}»
        </button>
      )}
      {gia.length > 0 && !(lei && gia.length === 1) && (
        <p class="gdr-riga">
          <span class="gdr-piano">C'è già:</span>
          {gia.map((n) => (
            <button key={n.file.path} type="button" class="gdr-lieve gdr-piccolo" onClick={() => manda(n.nome)}>
              {n.nome}
            </button>
          ))}
        </p>
      )}
    </form>
  );
}

/** Com'è la vita da quelle parti: usanze, tabù, nomi e leggi, letti dalle note che li raccontano. */
export function DaQuesteParti({ p, nota }: { p: Nucleo; nota: Nota }) {
  const doni = p.eredita.di(nota);
  if (!doni.length) return null;
  return (
    <section class="gdr-eredita">
      <h3>Da queste parti</h3>
      {doni.map(({ nota: n, via, righe }) => (
        <div key={n.file.path}>
          <LinkNota p={p} nota={n} da={nota.file.path} /> {via && <small>a {via.nome}</small>}
          <dl class="gdr-letti">
            {righe.map((r) => (
              <div key={r.etichetta}>
                <dt>{r.etichetta}</dt>
                <dd>
                  <ConLink p={p} testo={r.testo} da={n.file.path} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}
