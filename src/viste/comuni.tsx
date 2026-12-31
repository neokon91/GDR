/** @file Componenti e hook condivisi. */
import { Component, getLinkpath, MarkdownRenderer, Menu, setIcon } from "obsidian";
import { createContext, type ComponentChildren } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { motivo, senzaLink } from "../cuore/modello";
import { nuoviPf } from "../cuore/scontro";
import { testo } from "../cuore/valori";
import type { Azione } from "../finestre/scegli";
import type { Nota } from "../servizi/indice";
import type Nucleo from "../main";
import { useLink } from "./link";

let contate = 0;
/** Il nome di una casella per chi non la vede. Non `aria-label`: Obsidian ne farebbe un'etichetta sopra i campi vicini. */
export function useNome(etichetta: string) {
  const id = useRef("");
  id.current ||= `gdr-nome-${++contate}`;
  return [
    { "aria-labelledby": id.current },
    <span id={id.current} hidden>
      {etichetta}
    </span>,
  ] as const;
}

export function Icona({ nome }: { nome: string }) {
  const r = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (r.current) {
      r.current.empty();
      setIcon(r.current, nome);
    }
  }, [nome]);
  return <span class="gdr-icona" ref={r} aria-hidden="true" />;
}

/** L'elemento in cui è disegnato tutto il resto: dice se la sua scheda è quella davanti. */
export const Vista = createContext<HTMLElement | null>(null);
const inSecondoPiano = (el: HTMLElement | null): boolean => {
  const foglia = el?.closest<HTMLElement>(".workspace-leaf");
  return !!foglia && !foglia.isShown();
};
/** Ridisegna quando il mondo cambia. In una scheda che non si vede aspetta: lo fa quando torna davanti. */
export function useMondo(p: Nucleo): number {
  const [n, setN] = useState(0),
    el = useContext(Vista);
  useEffect(() => {
    let arretrato = false;
    const ridisegna = () => {
      arretrato = inSecondoPiano(el);
      if (!arretrato) setN((x) => x + 1);
    };
    const { workspace } = p.app,
      via = p.ascolta(ridisegna),
      torna = () => arretrato && ridisegna(),
      eventi = [workspace.on("active-leaf-change", torna), workspace.on("layout-change", torna)];
    return () => {
      via();
      for (const e of eventi) workspace.offref(e);
    };
  }, [p, el]);
  return n;
}

/** Markdown reso da Obsidian: link e incorporati funzionano come in una nota. */
export function Md({ p, testo: t, path, classe }: { p: Nucleo; testo: string; path: string; classe?: string }) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = r.current;
    if (!el) return;
    // Si prepara a parte e si scambia quando è pronto: niente lampi, e una resa in ritardo non si somma.
    let vivo = true;
    const c = new Component();
    const nuovo = createDiv();
    c.load();
    void MarkdownRenderer.render(p.app, t, nuovo, path, c).then(() => {
      if (vivo) el.replaceChildren(...Array.from(nuovo.childNodes));
    });
    return () => {
      vivo = false;
      c.unload();
    };
  }, [t, path]);
  // I link di Obsidian aprono sopra la nota che si ha davanti: al tavolo farebbero sparire la sessione.
  const apre = (e: MouseEvent) => {
    // Atlas segna i tiri dappertutto, ma li ascolta solo nelle sue viste: qui ci pensiamo noi.
    const dado = (e.target as HTMLElement).closest<HTMLElement>(".atlas-dice-link")?.dataset.formula;
    if (dado) {
      e.preventDefault();
      e.stopPropagation();
      p.dadi.tira(/^[+\-−]/.test(dado) ? `1d20${dado.replace("−", "-")}` : dado);
      return;
    }
    const link = (e.target as HTMLElement).closest<HTMLElement>("a.internal-link"),
      f = link && p.app.metadataCache.getFirstLinkpathDest(getLinkpath(link.dataset.href ?? ""), path);
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    void p.note.apri(f, e.ctrlKey || e.metaKey);
  };
  return <div ref={r} class={classe} onClickCapture={apre} />;
}

export function LinkNota({ p, nota, da, nome }: { p: Nucleo; nota: Nota; da?: string; nome?: string }) {
  const t = p.config.tipo(nota.tipo);
  return (
    <a
      class="gdr-link internal-link"
      href={nota.file.path}
      data-href={nota.file.path}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void p.note.apri(nota.file, e.ctrlKey || e.metaKey);
      }}
      onMouseOver={(e) =>
        p.app.workspace.trigger("hover-link", {
          event: e,
          source: "preview",
          hoverParent: p,
          targetEl: e.currentTarget,
          linktext: nota.file.path,
          sourcePath: da ?? "",
        })
      }
    >
      <Icona nome={t?.icona ?? "file"} /> {nome || nota.nome}
    </a>
  );
}

/** Un testo dell'utente coi suoi `[[link]]` che si aprono. */
export function ConLink({ p, testo: t, da }: { p: Nucleo; testo: string; da: string }) {
  return (
    <>
      {t.split(/(\[\[[^\]]+\]\])/).map((x, i) => {
        if (i % 2 === 0) return x;
        const f = p.note.risolvi(x, da),
          nota = f && p.indice.nota(f.path);
        return nota ? <LinkNota key={i} p={p} nota={nota} da={da} nome={motivo(x)} /> : senzaLink(x);
      })}
    </>
  );
}

/** Una casella che compare perché l'hai chiesta è già pronta per scriverci. */
export const pronta = (el: HTMLInputElement | null) => {
  if (el && !el.dataset.pronta) {
    el.dataset.pronta = "1";
    el.focus();
  }
};
/** Lo stesso per quello che la contiene: il cursore va alla sua prima casella. */
export const prontoDentro = (el: HTMLElement | null) =>
  pronta(el?.querySelector<HTMLInputElement>("input:not([type=checkbox]), textarea, select") ?? null);

/** Ridà il cursore a chi lo aveva prima che la nota si ridisegnasse. La stessa nota può essere aperta anche in una scheda nascosta: a quella non spetta. */
export function ridaiFuoco(p: Nucleo, id: string, el: HTMLElement | null) {
  if (p.schermo.fuoco !== id || !el?.isShown()) return;
  p.schermo.fuoco = "";
  el.focus();
  if (el instanceof HTMLInputElement) el.setSelectionRange(el.value.length, el.value.length);
}

const ultimaRiga = (bozza = "") => bozza.slice(bozza.lastIndexOf("\n") + 1);
const PAZIENZA = 3000;
/** Smette di raccogliere tasti: lo fa una casella alla volta. */
let basta = () => {};
/**
 * Da quando una riga parte a quando il blocco è ricreato il cursore non è in nessuna casella: i tasti battuti in quel
 * momento si mettono nella bozza, e la casella nuova li ritrova. Un Invio chiude la riga.
 */
function raccogli(p: Nucleo, id: string) {
  const { schermo } = p;
  basta();
  schermo.fuoco = id;
  const tasto = (e: KeyboardEvent) => {
    if (schermo.fuoco !== id) return basta();
    if (document.activeElement !== document.body || e.ctrlKey || e.metaKey || e.altKey) return;
    const prima = schermo.bozze.get(id) ?? "";
    if (e.key.length === 1) schermo.bozze.set(id, prima + e.key);
    else if (e.key === "Enter") schermo.bozze.set(id, `${prima}\n`);
    else if (e.key === "Backspace") schermo.bozze.set(id, prima.slice(0, -1));
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  basta = () => {
    window.removeEventListener("keydown", tasto, true);
    window.clearTimeout(scade);
  };
  const scade = window.setTimeout(basta, PAZIENZA);
  window.addEventListener("keydown", tasto, true);
}

/** Un campo di testo con Invio: aggiunge e resta pronto per la voce dopo. */
export function Aggiungi({
  p,
  id,
  etichetta,
  fatto,
  simili,
}: {
  p: Nucleo;
  id: string;
  etichetta: string;
  fatto: (t: string) => void;
  /** Nomi che esistono già e somigliano a quello che si sta scrivendo. */
  simili?: (t: string) => string[];
}) {
  const { bozze } = p.schermo;
  const [t, setT] = useState(() => ultimaRiga(bozze.get(id))),
    r = useRef<HTMLInputElement>(null);
  const [nome, nascosta] = useNome(etichetta);
  useLink(p, r);
  const scrive = (x: string) => {
    if (x) bozze.set(id, x);
    else bozze.delete(id);
    setT(x);
  };
  const manda = (x: string) => {
    if (!x) return;
    scrive("");
    raccogli(p, id);
    fatto(x);
  };
  // Scrivere nella nota può ricreare il blocco: chi stava scrivendo ritrova qui il cursore e quello che ha battuto intanto.
  useEffect(() => {
    const el = r.current,
      bozza = bozze.get(id) ?? "";
    if (!el?.isShown()) return;
    const resto = ultimaRiga(bozza);
    el.value = resto;
    scrive(resto);
    ridaiFuoco(p, id, el);
    for (const riga of bozza.split("\n").slice(0, -1)) {
      if (!riga.trim()) continue;
      raccogli(p, id);
      fatto(riga.trim());
    }
  }, []);
  const proposti = simili?.(t.trim()) ?? [];
  return (
    <form
      class="gdr-riga"
      onSubmit={(e) => {
        e.preventDefault();
        // Dalla casella, non dallo stato: chi scrive e preme subito Invio non perde le ultime lettere.
        manda((r.current?.value ?? t).trim());
      }}
    >
      {nascosta}
      <input
        ref={r}
        type="text"
        {...nome}
        placeholder={etichetta}
        value={t}
        onInput={(e) => scrive(e.currentTarget.value)}
      />
      <button type="submit">Aggiungi</button>
      {proposti.length > 0 && (
        <span class="gdr-riga gdr-simili">
          {proposti.map((x) => (
            <button key={x} type="button" class="gdr-lieve gdr-piccolo" onClick={() => manda(x)}>
              {x}
            </button>
          ))}
        </span>
      )}
    </form>
  );
}

/**
 * Una parte col suo titolo. Con `p` si può richiudere, e resta come la si è lasciata, dovunque ricompaia; `chiusa` dice
 * come si presenta a chi non ha ancora scelto.
 */
export function Sezione(props: {
  titolo: string;
  children: ComponentChildren;
  p?: Nucleo;
  chiusa?: boolean;
  azioni?: ComponentChildren;
}) {
  const { titolo, children, p, chiusa = false, azioni } = props,
    [, ridisegna] = useState(0),
    aperta = !p || !(p.dati.ripiegate[titolo] ?? chiusa);
  const cambia = () => {
    if (!p) return;
    p.dati.ripiegate = { ...p.dati.ripiegate, [titolo]: aperta };
    ridisegna((n) => n + 1);
    void p.salva();
  };
  return (
    <section class={`gdr-sezione ${aperta ? "" : "gdr-ripiegata"}`}>
      <div class="gdr-testa">
        <h2 class="gdr-titolo">
          {p ? (
            <button class="gdr-ripiega" aria-expanded={aperta} onClick={cambia}>
              {titolo} <Icona nome={aperta ? "chevron-down" : "chevron-right"} />
            </button>
          ) : (
            titolo
          )}
        </h2>
        {aperta && azioni}
      </div>
      {aperta && children}
    </section>
  );
}

export type AltraAzione = Azione & { attiva?: boolean };
/** Quello che serve ogni tanto: un pulsante solo, e un menu con la spiegazione accanto a ogni voce. */
export function AltreAzioni({ voci, nome = "Altre azioni" }: { voci: AltraAzione[]; nome?: string }) {
  if (!voci.length) return null;
  return (
    <button
      class="gdr-x clickable-icon gdr-altre"
      aria-label={nome}
      aria-haspopup="menu"
      onClick={(e) => {
        const m = new Menu().setUseNativeMenu(false),
          { left, bottom } = e.currentTarget.getBoundingClientRect();
        for (const v of voci)
          m.addItem((i) => {
            const detto = createFragment((f) => {
              f.appendText(v.titolo);
              if (v.sotto) f.createEl("small", { text: v.sotto, cls: "gdr-spiega" });
            });
            i.setTitle(detto)
              .setIcon(v.icona ?? null)
              .setChecked(v.attiva ?? null)
              .onClick(v.fai);
          });
        m.showAtPosition({ x: left, y: bottom + 4 }, e.currentTarget.ownerDocument);
      }}
    >
      <Icona nome="more-horizontal" />
    </button>
  );
}

/** Annulla l'ultima modifica, se è di questa nota: su un telefono non c'è Ctrl+Z. */
export const BottoneAnnulla = ({ p, path }: { p: Nucleo; path: string }) =>
  p.annulla.di(path) ? (
    <button class="gdr-x clickable-icon" aria-label="Annulla l'ultima modifica" onClick={() => void p.annulla.ultima()}>
      <Icona nome="undo-2" />
    </button>
  ) : null;

/** Un blocco col YAML rotto lo dice e non scrive. */
export const BloccoRotto = ({ errore }: { errore: string }) => (
  <div class="gdr">
    <p class="gdr-errore">
      Errore di sintassi nel blocco. Nessuna modifica sarà salvata finché non viene corretto: {errore} del blocco (spazi
      a inizio riga, due punti, parentesi).
    </p>
  </div>
);

/** Che cosa si tira per saperlo, se il gioco lo dice: «Storia, CD 15». */
export function Prova({ p, nota }: { p: Nucleo; nota: Nota }) {
  const s = p.config.modulo?.regole.sapere,
    prova = s?.prove[`${nota.tipo}.${testo(nota.fm.genere)}`] ?? s?.prove[nota.tipo];
  return prova ? <small class="gdr-prova">{`${prova}${s?.cd ? `, CD ${s.cd}` : ""}`}</small> : null;
}

export const Segreto = () => (
  <span class="gdr-segreto" title="Riservato al master: escluso dal sito dei giocatori">
    <Icona nome="eye-off" />
  </span>
);

/** Quanto manca a una data, o quanto è passato. Se non è una data del calendario lo dice: non entrerebbe nella cronologia. */
export function Quando({ p, data }: { p: Nucleo; data: string }) {
  if (!data) return null;
  if (!p.tempo.riconosce(data))
    return (
      <small class="gdr-errore">
        Data non riconosciuta dal calendario: esclusa dalla cronologia. Es. {p.tempo.esempio()}
      </small>
    );
  const quanto = p.tempo.quanto(data);
  return quanto ? <small>{quanto}</small> : null;
}

/** Accanto a una nascita l'età, accanto a una morte a quanti anni; per il resto, da quanto esiste e quanto è durato. */
export function Anni({ p, nota, campo }: { p: Nucleo; nota: Nota; campo: string }) {
  const vita = p.config.tipo(nota.tipo)?.vita,
    data = testo(nota.fm[campo]);
  if (!vita || !data || (campo !== vita.inizio && campo !== vita.fine)) return null;
  if (!p.tempo.riconosce(data)) return <Quando p={p} data={data} />;
  const a = p.tempo.anni(nota);
  if (!a || a.finito !== (campo === vita.fine)) return null;
  return <small>{a.finito ? `${nota.tipo === "personaggio" ? "a" : "dopo"} ${a.quanti}` : a.quanti}</small>;
}
/** Le date che si contraddicono, con le note da correggere. */
export function DateDubbie({ p, dubbi, di }: { p: Nucleo; dubbi: ReturnType<Nucleo["tempo"]["dubbi"]>; di?: Nota }) {
  return (
    <ul class="gdr-dubbi">
      {dubbi.map((d) => (
        <li key={d.chiave}>
          <span>
            {d.note
              .filter((n) => n.file.path !== di?.file.path)
              .map((n, i) => (
                <>
                  {i > 0 && ", "}
                  <LinkNota key={n.file.path} p={p} nota={n} />
                </>
              ))}
            {d.note.some((n) => n.file.path !== di?.file.path) ? ": " : ""}
            {d.testo}
          </span>
          <button
            class="gdr-lieve gdr-piccolo"
            title="Non segnalare più: la data è corretta"
            onClick={() => void p.tempo.vaBene(d.chiave)}
          >
            Ignora
          </button>
        </li>
      ))}
    </ul>
  );
}

/** I punti ferita: un numero nuovo, o quanto cambia. «-7» toglie, «+5» cura; mai sotto zero né oltre il massimo. */
export function PuntiFerita({
  nome,
  adesso,
  max,
  scrivi,
}: {
  nome: string;
  adesso?: number;
  max?: number;
  scrivi: (poi: number) => void;
}) {
  const cambia = (t: string) => {
    const poi = nuoviPf(t, adesso, max);
    if (poi !== undefined) scrivi(poi);
  };
  return (
    <span class="gdr-pf">
      <input
        key={adesso}
        type="text"
        inputMode="text"
        aria-label={`PF di ${nome}`}
        title="Nuovo valore, oppure -7 per i danni e +5 per le cure"
        defaultValue={adesso === undefined ? "" : String(adesso)}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const t = e.currentTarget.value.trim();
          if (t !== String(adesso ?? "")) cambia(t);
          e.currentTarget.value = adesso === undefined ? "" : String(adesso);
        }}
      />
      {max !== undefined && <small>/{max}</small>}
    </span>
  );
}
