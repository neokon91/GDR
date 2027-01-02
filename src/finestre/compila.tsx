/** @file Modifica dei campi di una nota a tutto schermo, un campo alla volta, per telefono e tablet. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  aParte,
  cheCose,
  chiaveLegame,
  inVista,
  leggibile,
  nomeDa,
  perGenere,
  perSezione,
  riguarda,
  senzaLink,
  type Campo,
  type Tipo,
} from "../cuore/modello";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { CampoNota, opzioniDi } from "../viste/campo";
import { Anni, BottoneAnnulla, eCasella, eTesto, Icona, Quando, Segreto, useMondo } from "../viste/comuni";
import { RigheDi } from "../viste/rivelazioni";
import { Idee } from "../viste/voce";

const TASTIERA: Campo["tipo"][] = ["testo", "numero", "lista"];

export class FinestraCompila extends Modal {
  /** `chiave`: campo aperto all'avvio; se vuota mostra l'elenco dei campi. */
  constructor(
    private p: Nucleo,
    private path: string,
    private chiave = "",
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-finestra-campi");
    this.setTitle(this.p.indice.nota(this.path)?.nome ?? "");
    render(<Compila p={this.p} path={this.path} chiave={this.chiave} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

type Gruppo = { titolo: string; campi: Campo[]; altri: Campo[]; relazioni: string[] };
/** Campi pertinenti per sezione, divisi tra quelli in uso e gli altri. */
function gruppi(p: Nucleo, nota: Nota, tipo: Tipo): Gruppo[] {
  const { fm } = nota,
    che = cheCose(tipo.campi, fm),
    pieno = (c: Campo) => leggibile(c, fm[c.chiave]) !== "",
    suoi = tipo.campi.filter((c) => !c.pannello && (riguarda(c, che) || pieno(c)));
  const testa = suoi.filter((c) => ["genere", "in_breve"].includes(c.chiave)),
    assi = suoi.filter((c) => c.asse).map((c) => perGenere(c, testo(fm.genere)));
  const divisi = perSezione(
    tipo,
    suoi.filter((c) => !testa.includes(c)),
  );
  const nomi = [...new Set([...tipo.sezioni.map((x) => x.titolo), ...divisi.map((x) => x.titolo)])];
  return [
    { titolo: "", campi: testa, altri: [], relazioni: [] },
    ...nomi.map((titolo) => {
      const tutti = divisi.find((x) => x.titolo === titolo)?.campi ?? [],
        consueti = inVista(
          tutti.filter((c) => !pieno(c)),
          che,
          p.indice.usati(tipo.id),
        ),
        campi = tutti.filter((c) => pieno(c) || consueti.includes(c));
      return {
        titolo,
        campi,
        altri: tutti.filter((c) => !campi.includes(c)),
        relazioni: tipo.sezioni.find((x) => x.titolo === titolo)?.relazioni ?? [],
      };
    }),
    { titolo: "Profilo, da 1 a 5", campi: assi, altri: [], relazioni: [] },
  ].filter((x) => x.campi.length + x.altri.length + x.relazioni.length);
}

function Compila(props: { p: Nucleo; path: string; chiave: string; chiudi: () => void }) {
  const { p, path, chiudi } = props;
  useMondo(p);
  const [quale, setQuale] = useState(props.chiave);
  const nota = p.indice.nota(path),
    base = nota && p.config.tipo(nota.tipo);
  if (!nota || !base) return <p>Nota non disponibile.</p>;
  const tipo = p.campagne.vesti(base),
    tutti = gruppi(p, nota, tipo),
    fila = tutti.flatMap((g) => g.campi).filter((c) => c.tipo !== "si_no"),
    campo = tutti.flatMap((g) => [...g.campi, ...g.altri]).find((c) => c.chiave === quale);
  if (!campo) return <Indice p={p} nota={nota} tipo={tipo} tutti={tutti} apri={setQuale} chiudi={chiudi} />;
  // Un campo non in uso segue l'ultimo della propria sezione.
  if (!fila.includes(campo)) {
    const g = tutti.find((x) => x.altri.includes(campo)),
      dopo = g?.campi.filter((c) => fila.includes(c)).at(-1);
    fila.splice(dopo ? fila.indexOf(dopo) + 1 : fila.length, 0, campo);
  }
  const i = fila.indexOf(campo);
  return (
    <UnCampo
      key={campo.chiave}
      p={p}
      nota={nota}
      tipo={tipo}
      campo={campo}
      dove={tutti.find((g) => g.campi.includes(campo) || g.altri.includes(campo))?.titolo ?? ""}
      prima={fila[i - 1]}
      dopo={fila[i + 1]}
      apri={setQuale}
      chiudi={chiudi}
    />
  );
}

type Props = { p: Nucleo; nota: Nota; tipo: Tipo; apri: (chiave: string) => void; chiudi: () => void };

/** Elenco dei campi con il relativo valore, delle relazioni e delle altre parti della nota. */
function Indice({ p, nota, tipo, tutti, apri, chiudi }: Props & { tutti: Gruppo[] }) {
  const [estese, setEstese] = useState<string[]>([]);
  const { fm, file } = nota;
  const riga = (c: Campo) =>
    c.tipo === "si_no" ? (
      <label key={c.chiave} class="gdr-riga-campo gdr-interruttore">
        <span>
          {c.etichetta} {c.segreto && <Segreto />}
        </span>
        <input
          type="checkbox"
          class="gdr-levetta"
          checked={fm[c.chiave] === true}
          onChange={(e) => void p.note.scriviCampo(nota, c, e.currentTarget.checked)}
        />
      </label>
    ) : (
      <button key={c.chiave} class="gdr-riga-campo" onClick={() => apri(c.chiave)}>
        <span>
          {c.etichetta} {c.segreto && <Segreto />}
        </span>
        <b>{senzaLink(leggibile(c, fm[c.chiave]))}</b>
        <Icona nome="chevron-right" />
      </button>
    );
  const legami = p.indice.legami(nota);
  const relazione = (k: string) => {
    const inversa = k.startsWith("-"),
      r = p.config.modello.relazioni.find((x) => chiaveLegame(x, inversa) === k);
    if (!r) return null;
    const capi = inversa ? r.da : r.a,
      suoi = legami.filter((l) => l.relazione === r && l.inversa === inversa && l.altra);
    if (capi.length && !capi.some((t) => p.config.tipo(t))) return null;
    return (
      <button key={k} class="gdr-riga-campo" onClick={() => p.legami.collegaCon(nota, r, inversa)}>
        <span>{nomeDa(r, tipo.id, inversa)}</span>
        <b>{suoi.map((l) => l.altra!.nome).join(", ")}</b>
        <Icona nome="plus" />
      </button>
    );
  };
  return (
    <div class="gdr gdr-indice-campi">
      <div class="gdr-riga">
        <button
          onClick={() => {
            chiudi();
            p.note.cursoreNelTesto();
          }}
        >
          <Icona nome="pen-line" /> Testo
        </button>
        <button onClick={() => p.note.scegliImmagine(file)}>
          <Icona nome="image" /> Immagine
        </button>
        <BottoneAnnulla p={p} path={file.path} />
      </div>
      {tutti.map((g) => (
        <section key={g.titolo}>
          {g.titolo && <h3>{g.titolo}</h3>}
          {[...g.campi, ...(estese.includes(g.titolo) ? g.altri : [])].map(riga)}
          {g.relazioni.map(relazione)}
          {g.altri.length > 0 && !estese.includes(g.titolo) && (
            <button class="gdr-lieve gdr-piccolo" onClick={() => setEstese((x) => [...x, g.titolo])}>
              Altri {g.altri.length} campi
            </button>
          )}
        </section>
      ))}
    </div>
  );
}

function UnCampo(props: Props & { campo: Campo; dove: string; prima: Campo | undefined; dopo: Campo | undefined }) {
  const { p, nota, tipo, campo: c, dove, prima, dopo, apri, chiudi } = props,
    r = useRef<HTMLDivElement>(null),
    [giro, setGiro] = useState(0),
    valore = nota.fm[c.chiave],
    scritto = TASTIERA.includes(c.tipo) && !aParte(c);
  const scrivi = (v: unknown) => p.note.scriviCampo(nota, c, v);
  // Esecuzione sincrona, per mantenere aperta la tastiera nel passaggio tra i campi.
  useLayoutEffect(() => {
    if (!scritto) return;
    const el = r.current?.querySelector<HTMLTextAreaElement | HTMLInputElement>("textarea, input");
    if (!el) return;
    el.enterKeyHint = dopo ? "next" : "done";
    el.focus();
    if (el instanceof HTMLTextAreaElement) el.setSelectionRange(el.value.length, el.value.length);
  }, [giro]);
  const avanti = () => (dopo ? apri(dopo.chiave) : chiudi());
  /** Inserisce `[[` alla posizione del cursore, che apre i suggerimenti delle note. */
  const cita = () => {
    const el = r.current?.querySelector("textarea");
    if (!el) return;
    const attaccato = /\S$/.test(el.value.slice(0, el.selectionStart));
    el.setRangeText(attaccato ? " [[" : "[[", el.selectionStart, el.selectionEnd, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
  };
  // Mantiene il cursore nel campo, che altrimenti chiuderebbe la tastiera.
  const fermo = (e: PointerEvent | MouseEvent) => e.preventDefault();
  return (
    <div class="gdr gdr-un-campo">
      <button class="gdr-lieve gdr-piccolo" onClick={() => apri("")}>
        <Icona nome="list" /> Tutti i campi
      </button>
      <h3>
        {c.etichetta} {c.segreto && <Segreto />} {dove && <small>{dove}</small>}
      </h3>
      <div
        ref={r}
        class="gdr-scrive"
        key={giro}
        onKeyDown={(e) => {
          const casella = e.target;
          if (e.key !== "Enter") return;
          if (!e.shiftKey && !e.isComposing && eCasella(casella)) {
            if (casella.type !== "number") return;
            e.preventDefault();
            avanti();
          } else if (e.defaultPrevented && eTesto(casella))
            // Con i suggerimenti aperti Invio seleziona la nota e il campo mantiene il cursore.
            if (casella.ownerDocument.activeElement !== casella) avanti();
        }}
      >
        {c.tipo === "righe" ? (
          <RigheDi p={p} nota={nota} campo={c} />
        ) : c.tipo === "scelta" && !c.poli.length ? (
          <Opzioni p={p} tipo={tipo} campo={c} valore={testo(valore)} scrivi={scrivi} />
        ) : (
          <CampoNota p={p} campo={c} valore={valore} scrivi={scrivi} />
        )}
        {c.chiave === tipo.data ? <Quando p={p} data={testo(valore)} /> : <Anni p={p} nota={nota} campo={c.chiave} />}
      </div>
      <div class="gdr-riga gdr-passi-campo">
        <button aria-label="Campo precedente" disabled={!prima} onMouseDown={fermo} onClick={() => apri(prima!.chiave)}>
          <Icona nome="chevron-left" />
        </button>
        {scritto && c.tipo !== "numero" && (
          <button onMouseDown={fermo} onClick={cita}>
            <Icona nome="link" /> Cita
          </button>
        )}
        <button class="mod-cta" onMouseDown={fermo} onClick={avanti}>
          {dopo ? (
            <>
              Avanti <Icona nome="chevron-right" />
            </>
          ) : (
            "Fatto"
          )}
        </button>
      </div>
      {p.carattere.ha(tipo.id, c.chiave) && (
        <section>
          <h4>Suggerimenti</h4>
          <Idee p={p} nota={nota} tipo={tipo} c={c} fatto={() => setGiro((x) => x + 1)} />
        </section>
      )}
    </div>
  );
}

/** Opzioni di una scelta come pulsanti, con la descrizione dei generi. Un secondo tocco rimuove il valore. */
function Opzioni(props: { p: Nucleo; tipo: Tipo; campo: Campo; valore: string; scrivi: (v: unknown) => unknown }) {
  const { p, tipo, campo, scrivi } = props;
  const [ora, setOra] = useState(props.valore),
    [altro, setAltro] = useState("");
  const scegli = (v: string) => {
    setOra(v);
    scrivi(v || null);
  };
  const aggiungi = () => {
    if (altro.trim()) scegli(altro.trim());
    setAltro("");
  };
  return (
    <div class="gdr-opzioni" role="radiogroup" aria-label={campo.etichetta}>
      {opzioniDi(p, campo, [ora]).map((o) => {
        const spiega = campo.chiave === "genere" && tipo.generi.find((g) => g.nome === o.valore)?.descrizione;
        return (
          <button
            key={o.valore}
            type="button"
            role="radio"
            aria-checked={ora === o.valore}
            onClick={() => scegli(ora === o.valore ? "" : o.valore)}
          >
            {o.nome}
            {spiega && <small>{spiega}</small>}
          </button>
        );
      })}
      {campo.libera && (
        <input
          type="text"
          aria-label={`${campo.etichetta}: altro`}
          placeholder="Altro…"
          value={altro}
          onInput={(e) => setAltro(e.currentTarget.value)}
          onBlur={aggiungi}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.isComposing) return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
        />
      )}
    </div>
  );
}
