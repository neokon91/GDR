// LA VOCE: la pagina di un'enciclopedia. Sopra l'essenziale, in mezzo il testo di chi scrive, sotto tutto il resto.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { cheCose, leggibile, riguarda, type Campo, type Domanda, type Partenza, type Tipo } from "../cuore/modello";
import { testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, ConLink } from "./comuni";
import { useLink } from "./link";

/** Quante domande alla volta: di più sono un modulo. */
const ALLA_VOLTA = 3;

/** Come si chiede il genere: è la prima domanda, le altre dipendono da quello. */
const chiedeGenere = (c: Campo) => (c.etichetta === "Tipo" ? "Che cos'è?" : c.etichetta);
/** La prossima domanda di una nota: la stessa che si trova aprendola. */
export function prossimaDomanda(tipo: Tipo, fm: Dati): string {
  const genere = tipo.campi.find((c) => c.chiave === "genere");
  if (genere && !testo(fm.genere)) return chiedeGenere(genere);
  return daChiedere(tipo, fm)[0]?.domanda ?? "Racconta con parole tue";
}
/** Le domande che riguardano questa nota e non hanno ancora risposta. */
export function daChiedere(tipo: Tipo, fm: Dati): (Domanda & { c: Campo })[] {
  const che = cheCose(tipo.campi, fm);
  return (tipo.voce?.domande ?? []).flatMap((d) => {
    const c = tipo.campi.find((c) => c.chiave === d.campo);
    return c && riguarda(c, che) && !leggibile(c, fm[c.chiave]) ? [{ ...d, c }] : [];
  });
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
  const genere = tipo.campi.find((c) => c.chiave === "genere");
  const racconta = senzaTesto && (
    <button class="gdr-piccolo gdr-inizio" onClick={() => p.note.cursoreNelTesto()}>
      <Icona nome="pen-line" /> Racconta con parole tue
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
      {visibili.slice(0, ALLA_VOLTA).map(({ domanda, c }) => (
        <div key={c.chiave}>
          {scrive === c.chiave ? (
            <>
              <h3>{domanda}</h3>
              {pezzo(c)}
            </>
          ) : (
            <button class="gdr-lieve" onClick={() => comincia(c)}>
              {domanda}
            </button>
          )}
        </div>
      ))}
      {racconta}
    </section>
  );
}

/** Da una voce ne nasce un'altra, già collegata: un nome, se si vuole una frase, e si resta qui. */
export function AggiungiQui({ p, nota, tipo }: { p: Nucleo; nota: Nota; tipo: Tipo }) {
  const [che, setChe] = useState<Partenza | null>(null),
    [fatte, setFatte] = useState<Nota[]>([]),
    casa = useRef<HTMLElement>(null);
  const partenze = (tipo.voce?.aggiungi ?? []).filter(
    (x) => p.config.tipo(x.tipo) && (!x.per.length || x.per.includes(testo(nota.fm.genere))),
  );
  if (!partenze.length) return null;
  return (
    <section class="gdr-aggiungi-qui" ref={casa}>
      <div class="gdr-riga">
        <span class="gdr-piano">Aggiungi</span>
        {partenze.map((x) => (
          <button
            key={x.nome}
            class="gdr-piccolo"
            aria-pressed={che?.nome === x.nome}
            onClick={() => {
              // Già aperto: chi preme di nuovo vuole aggiungerne un'altra, e si rimette a scrivere.
              if (che?.nome === x.nome) casa.current?.querySelector("input")?.focus();
              else setChe(x);
            }}
          >
            <Icona nome={p.config.tipo(x.tipo)!.icona} /> {x.nome}
          </button>
        ))}
      </div>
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
        placeholder="Una frase per presentarla, se vuoi"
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
