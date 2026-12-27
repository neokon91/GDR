import { ItemView, type WorkspaceLeaf } from "obsidian";
import { render, type ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { cerca, conDadi, piano, type Voce } from "../cuore/catalogo";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { RIQUADRI, VISTA_MASTER, type Riquadro } from "../servizi/master";
import { FinestraNumeri } from "../finestre/creazione";
import { TempoVero } from "./al-tavolo";
import { Breve } from "./breve";
import { Aggiungi, Icona, LinkNota, Md, Sezione, useMondo, Vista } from "./comuni";
import { Minaccia } from "./orologio";
import { Riparo } from "./riparo";
import { TabelleRapide } from "./tabelle-rapide";
import { Viaggio } from "./viaggio";

export class VistaMaster extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_MASTER;
  }
  getDisplayText() {
    return "Schermo del master";
  }
  getIcon() {
    return "layout-dashboard";
  }
  async onOpen() {
    this.contentEl.empty();
    render(
      <Vista.Provider value={this.contentEl}>
        <Riparo>
          <Schermo p={this.p} />
        </Riparo>
      </Vista.Provider>,
      this.contentEl,
    );
  }
  async onClose() {
    render(null, this.contentEl);
  }
}

function Schermo({ p }: { p: Nucleo }) {
  useMondo(p);
  const { master } = p,
    sessione = p.indice.ultimaSessione();
  const annota = sessione ? (t: string) => void p.sessioni.annota(sessione, t) : undefined;
  const riquadri: Record<Riquadro, ComponentChildren> = {
    gruppo: <GruppoInBreve p={p} />,
    orologi: <Orologi p={p} />,
    tempo: <TempoVero p={p} />,
    appunti: sessione && annota && (
      <Sezione titolo="Appunti">
        <Aggiungi p={p} id="master-appunti" etichetta="Annota un evento" fatto={annota} />
        <small class="gdr-piano">
          Vanno in <LinkNota p={p} nota={sessione} />
        </small>
      </Sezione>
    ),
    viaggio: <Viaggio p={p} prendi={annota} />,
    tabelle: <TabelleRapide p={p} prendi={annota} />,
  };
  const colonna = (...rr: Riquadro[]) => (
    <div>{rr.map((r) => (master.siVede(r) ? <Riparo key={r}>{riquadri[r]}</Riparo> : null))}</div>
  );
  return (
    <div class="gdr gdr-master">
      <header class="gdr-testa">
        <h1>Schermo del master</h1>
        <div class="gdr-riga">
          <details class="gdr-riquadri">
            <summary>Riquadri</summary>
            <div>
              {(Object.keys(RIQUADRI) as Riquadro[]).map((r) => (
                <label key={r}>
                  <input
                    type="checkbox"
                    checked={master.siVede(r)}
                    onChange={(e) => void master.mostra(r, e.currentTarget.checked)}
                  />{" "}
                  {RIQUADRI[r]}
                </label>
              ))}
            </div>
          </details>
          <button
            class="gdr-piccolo"
            title="Regole fissate e condizioni, due pagine A5 per foglio"
            onClick={() => void master.stampa()}
          >
            <Icona nome="printer" /> Stampa
          </button>
        </div>
      </header>
      <div class="gdr-colonne">
        {colonna("gruppo", "orologi", "tempo", "appunti")}
        <Regole p={p} />
        {colonna("viaggio", "tabelle")}
      </div>
    </div>
  );
}

/** Quelle aperte, finché Obsidian resta acceso. */
const aperte = new Set<string>();
const TROVATE = 8;

function Regole({ p }: { p: Nucleo }) {
  const { master, contenuti } = p,
    [q, setQ] = useState(""),
    [cond, setCond] = useState(""),
    [, ridisegna] = useState(0);
  const fissate = master.fissate(),
    condizioni = master.condizioni(),
    aperta = condizioni.find((v) => v.id === cond),
    consigliate = fissate.length ? [] : master.consigliate();
  const suo = piano(q.trim()),
    voci = suo ? cerca(contenuti.voci(), q, "", TROVATE) : [],
    note = suo
      ? p.indice
          .tutte()
          .filter((n) => piano(n.nome).includes(suo))
          .slice(0, TROVATE)
      : [];
  const prendi = (id: string) => {
    aperte.add(id);
    setQ("");
    if (!master.ha(id)) void master.fissa(id);
    else ridisegna((n) => n + 1);
  };
  return (
    <div class="gdr-regole-fissate">
      <Sezione titolo="Regole e note">
        <input
          type="search"
          aria-label="Cerca una regola o una nota da fissare"
          placeholder="Cerca una regola, un incantesimo, una nota"
          value={q}
          onInput={(e) => setQ(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const id = voci[0] ? `voce:${voci[0].id}` : note[0]?.file.path;
            if (id) prendi(id);
          }}
        />
        {suo && (
          <div class="gdr-risultati">
            {voci.map((v) => (
              <button key={v.id} onClick={() => prendi(`voce:${v.id}`)}>
                <Icona nome={master.ha(`voce:${v.id}`) ? "check" : "pin"} /> <b>{v.nome}</b>{" "}
                <small>{v.riga || v.genere}</small>
              </button>
            ))}
            {note.map((n) => (
              <button key={n.file.path} onClick={() => prendi(n.file.path)}>
                <Icona nome={master.ha(n.file.path) ? "check" : "pin"} /> <b>{n.nome}</b>{" "}
                <small>{p.config.tipo(n.tipo)?.nome}</small>
              </button>
            ))}
            {!voci.length && !note.length && <p class="gdr-piano">Nessun risultato.</p>}
          </div>
        )}
        {consigliate.length > 0 && !suo && (
          <div class="gdr-vuoto">
            <p class="gdr-piano">
              Qui restano le regole e le note che ti servono sempre. Per cominciare puoi fissare quelle che al tavolo si
              cercano più spesso: {consigliate.map((v) => v.nome.toLowerCase()).join(", ")}.
            </p>
            <button class="mod-cta" onClick={() => void master.fissaConsigliate()}>
              <Icona nome="pin" /> Fissa le regole più usate
            </button>
          </div>
        )}
        {!fissate.length && !consigliate.length && !suo && (
          <p class="gdr-piano">Cerca una nota e fissala: resta qui da una sessione all'altra.</p>
        )}
        {fissate.map(({ id, voce, nota }, i) => (
          <details
            key={id}
            class="gdr-fissata"
            open={aperte.has(id)}
            onToggle={(e) => (e.currentTarget.open ? aperte.add(id) : aperte.delete(id))}
          >
            <summary>
              <b>{voce?.nome ?? nota!.nome}</b>{" "}
              <small>{voce ? voce.genere !== "Regole" && voce.riga : p.config.tipo(nota!.tipo)?.nome}</small>
            </summary>
            {voce ? <TestoVoce p={p} v={voce} /> : <Breve p={p} path={nota!.file.path} />}
            <div class="gdr-riga">
              {nota && <LinkNota p={p} nota={nota} nome="Apri la nota" />}
              {i > 0 && (
                <button class="gdr-lieve gdr-piccolo" onClick={() => void master.sopra(id)}>
                  <Icona nome="arrow-up" /> Sposta in alto
                </button>
              )}
              <button class="gdr-lieve gdr-piccolo" onClick={() => void master.fissa(id)}>
                <Icona nome="pin-off" /> Rimuovi
              </button>
            </div>
          </details>
        ))}
      </Sezione>
      {condizioni.length > 0 && (
        <Sezione titolo="Condizioni">
          <div class="gdr-riga">
            {condizioni.map((v) => (
              <button
                key={v.id}
                class="gdr-piccolo"
                aria-pressed={cond === v.id}
                onClick={() => setCond(cond === v.id ? "" : v.id)}
              >
                {v.nome}
              </button>
            ))}
          </div>
          {aperta && <TestoVoce p={p} v={aperta} />}
        </Sezione>
      )}
    </div>
  );
}
const TestoVoce = ({ p, v }: { p: Nucleo; v: Voce }) => (
  <Md p={p} testo={conDadi(p.contenuti.testo(v), p.config.modulo?.dado)} path="" classe="gdr-voce-testo" />
);

/** I numeri che si chiedono ai giocatori ogni cinque minuti, e i PF da tenere aggiornati. */
function GruppoInBreve({ p }: { p: Nucleo }) {
  const gruppo = p.indice.gruppo();
  if (!gruppo.length) return null;
  const colonne = p.master.colonne(),
    conPf = !!p.config.modulo?.campi.personaggio?.some((c) => c.chiave === "pf");
  return (
    <Sezione titolo="Il gruppo">
      <table class="gdr-in-breve">
        <thead>
          <tr>
            <th scope="col">Nome</th>
            {conPf && <th scope="col">PF</th>}
            {colonne.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {gruppo.map((n) => (
            <tr key={n.file.path}>
              <th scope="row">
                <LinkNota p={p} nota={n} />
              </th>
              {conPf && (
                <td>
                  <Pf p={p} nota={n} />
                </td>
              )}
              {p.master.valori(n).map((v, i) => (
                <td key={i}>{v || <span class="gdr-piano">–</span>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {/* Una riga di trattini non serve a nessuno: da qui si riempie. */}
      {colonne.length > 0 && gruppo.some((n) => !p.master.valori(n).some(Boolean)) && (
        <button class="gdr-piccolo" onClick={() => new FinestraNumeri(p).open()}>
          <Icona nome="table" /> Inserisci i numeri del gruppo
        </button>
      )}
    </Sezione>
  );
}
/** Un numero nuovo, o quanto cambia: «-7» toglie, «+5» cura. */
function Pf({ p, nota }: { p: Nucleo; nota: Nota }) {
  const g = p.qui.numeri(nota),
    ora = numero(g.pf),
    max = numero(g.pf_max),
    adesso = ora ?? max;
  const scrivi = (t: string) => {
    const n = numero(t.replace("−", "-"));
    if (n === undefined) return;
    const poi = /^\s*[+\-−]/.test(t) ? (adesso ?? 0) + n : n;
    void p.agganci.aMano(nota, "pf", Math.max(0, max === undefined ? poi : Math.min(poi, max)));
  };
  return (
    <span class="gdr-pf">
      <input
        key={adesso}
        type="text"
        inputMode="text"
        aria-label={`PF di ${nota.nome}`}
        title="Un numero nuovo, oppure -7 per il danno e +5 per la cura"
        defaultValue={adesso === undefined ? "" : String(adesso)}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const t = e.currentTarget.value.trim();
          if (t !== String(adesso ?? "")) scrivi(t);
          e.currentTarget.value = adesso === undefined ? "" : String(adesso);
        }}
      />
      {max !== undefined && <small>/{max}</small>}
    </span>
  );
}

function Orologi({ p }: { p: Nucleo }) {
  const minacce = p.tempo.daSeguire();
  if (!minacce.length) return null;
  return (
    <Sezione titolo="Orologi">
      {minacce.map(({ nota, orologio }) => (
        <Minaccia key={nota.file.path} p={p} nota={nota} o={orologio} />
      ))}
    </Sezione>
  );
}
