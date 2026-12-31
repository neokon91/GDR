// GENERA: tutti i generatori, da cercare per nome; e il completamento di una scheda, campo per campo.
import { Modal } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { piano } from "../cuore/catalogo";
import { aElenco, eElenco, cheCose, diBase, leggibile, riguarda, type Campo, type Tipo } from "../cuore/modello";
import { numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { ConLink, Icona } from "../viste/comuni";
import { TuttiGeneratori } from "../viste/generatori";
import { Tratti } from "../viste/profilo";

export class FinestraGenera extends Modal {
  constructor(
    private p: Nucleo,
    private prendi?: (t: string) => void,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Generatori");
    render(<Genera p={this.p} prendi={this.prendi} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Genera({ p, prendi, chiudi }: { p: Nucleo; prendi?: (t: string) => void; chiudi: () => void }) {
  const [q, setQ] = useState("");
  const quali = p.qui.generatori.filter((g) => piano(`${g.nome} ${g.gruppo}`).includes(piano(q)));
  return (
    <div class="gdr gdr-crea">
      <input
        type="search"
        aria-label="Cerca un generatore"
        placeholder="Cerca un generatore"
        value={q}
        onInput={(e) => setQ(e.currentTarget.value)}
      />
      {quali.length ? (
        <TuttiGeneratori p={p} quali={quali} prendi={prendi} fatto={chiudi} />
      ) : (
        <p class="gdr-piano">Nessun generatore con questo nome.</p>
      )}
    </div>
  );
}

/** I campi vuoti di una nota per cui esistono suggerimenti. */
export const daCompletare = (p: Nucleo, nota: Nota, tipo: Tipo): Campo[] =>
  tipo.campi.filter(
    (c) =>
      !c.asse &&
      !leggibile(c, nota.fm[c.chiave]) &&
      riguarda(c, cheCose(tipo.campi, nota.fm)) &&
      p.carattere.ha(tipo.id, c.chiave),
  );

export class FinestraCompleta extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
    private tipo: Tipo,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Completa «${this.nota.nome}»`);
    render(<Completa p={this.p} nota={this.nota} tipo={this.tipo} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
/** Prima il profilo, attorno a quello delle note vicine; poi una proposta per ogni campo, che gli somigli. */
function Completa({ p, nota, tipo, chiudi }: { p: Nucleo; nota: Nota; tipo: Tipo; chiudi: () => void }) {
  const che = cheCose(tipo.campi, nota.fm),
    chieste = new Set(tipo.voce?.domande.map((d) => d.campo)),
    campi = daCompletare(p, nota, tipo),
    assi = tipo.campi.filter((c) => c.asse && riguarda(c, che) && numero(nota.fm[c.chiave]) === undefined);
  const [profilo, setProfilo] = useState<Dati>({}),
    [conProfilo, setConProfilo] = useState(true),
    [proposte, setProposte] = useState<Record<string, string>>({}),
    [tolti, setTolti] = useState<Set<string>>(
      // Subito quelli che la scheda chiede; gli altri si aggiungono, o la nota nasce già piena.
      () => new Set(campi.filter((c) => !diBase(c, che) && !chieste.has(c.chiave)).map((c) => c.chiave)),
    );
  const fm = conProfilo ? { ...nota.fm, ...profilo } : nota.fm;
  const tira = async (quali: Campo[], per: Dati) => {
    const nuove: Record<string, string> = {};
    for (const c of quali) nuove[c.chiave] = await p.carattere.tira(c.chiave, proposte[c.chiave], tipo.id, per);
    setProposte((x) => ({ ...x, ...nuove }));
  };
  const daCapo = (si = conProfilo) => {
    const nuovo = p.qui.profilo(
      assi.map((c) => c.chiave),
      p.profili.attorno(nota),
    );
    setProfilo(nuovo);
    void tira(campi, si ? { ...nota.fm, ...nuovo } : nota.fm);
  };
  useEffect(() => daCapo(), []);
  const presi = campi.filter((c) => !tolti.has(c.chiave) && proposte[c.chiave]);
  const compila = async () => {
    chiudi();
    await p.note.cambiaFm(nota.file, (x) => {
      // Un campo riempito nel frattempo resta com'è.
      for (const c of presi)
        if (!leggibile(c, x[c.chiave]))
          x[c.chiave] = eElenco(c) ? aElenco(c, testo(proposte[c.chiave])) : proposte[c.chiave];
      if (conProfilo)
        for (const c of assi)
          if (x[c.chiave] === undefined && profilo[c.chiave] !== 3 && profilo[c.chiave] !== undefined)
            x[c.chiave] = profilo[c.chiave];
    });
  };
  return (
    <form
      class="gdr gdr-crea"
      onSubmit={(e) => {
        e.preventDefault();
        void compila();
      }}
    >
      {assi.length > 0 && (
        <label class="gdr-riga">
          <input
            type="checkbox"
            checked={conProfilo}
            onChange={(e) => {
              setConProfilo(e.currentTarget.checked);
              daCapo(e.currentTarget.checked);
            }}
          />
          Genera anche il profilo
        </label>
      )}
      <Tratti p={p} tipo={tipo} fm={fm} />
      {campi.map((c) => (
        <div key={c.chiave} class="gdr-riga gdr-proposta-campo">
          <label>
            <input
              type="checkbox"
              checked={!tolti.has(c.chiave)}
              onChange={() => {
                const x = new Set(tolti);
                if (!x.delete(c.chiave)) x.add(c.chiave);
                setTolti(x);
              }}
            />
            <span>
              <small>{c.etichetta}</small>
              <ConLink p={p} testo={testo(proposte[c.chiave])} da="" />
            </span>
          </label>
          <button
            type="button"
            class="gdr-x clickable-icon"
            aria-label={`Ritira ${c.etichetta}`}
            onClick={() => void tira([c], fm)}
          >
            <Icona nome="dices" />
          </button>
        </div>
      ))}
      <div class="gdr-riga">
        <button type="submit" class="mod-cta" disabled={!presi.length && !(conProfilo && assi.length)}>
          Compila la scheda
        </button>
        <button type="button" onClick={() => daCapo()}>
          <Icona nome="dices" /> Tira tutto di nuovo
        </button>
      </div>
      <p class="gdr-piano">I campi già compilati non cambiano. L'operazione si annulla dalla scheda.</p>
    </form>
  );
}
