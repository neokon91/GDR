/** @file Vista «Gestione del mondo»: tipi, elenco delle note e scheda da compilare. */
import { ItemView, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { type Tipo } from "../cuore/modello";
import { FinestraGenera } from "../finestre/genera";
import type Nucleo from "../main";
import { VISTA_GESTIONE, type Scelta, type Stato } from "../servizi/gestione";
import type { Nota } from "../servizi/indice";
import { DateDubbie, Icona, useMondo, Vista } from "./comuni";
import { TAVOLO } from "./frontespizio";
import { Copie, DaCollegare, Filtrate, Nominate, Rotte } from "./gestione-controlli";
import { Elenco } from "./gestione-elenco";
import { Barra } from "./gestione-scheda";
import { Riparo } from "./riparo";

export class VistaGestione extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private p: Nucleo,
  ) {
    super(leaf);
  }
  getViewType() {
    return VISTA_GESTIONE;
  }
  getDisplayText() {
    return "Gestione del mondo";
  }
  getIcon() {
    return "library-big";
  }
  async onOpen() {
    this.contentEl.empty();
    render(
      <Vista.Provider value={this.contentEl}>
        <Riparo>
          <Gestione p={this.p} />
        </Riparo>
      </Vista.Provider>,
      this.contentEl,
    );
  }
  async onClose() {
    render(null, this.contentEl);
  }
}

const media = (ss: Stato[]) => (ss.length ? Math.round(ss.reduce((n, s) => n + s.quanto, 0) / ss.length) : 0);
const uguale = (a: Scelta, b: Scelta) => JSON.stringify(a) === JSON.stringify(b);

/** Controlli disponibili, con le note interessate. */
function controlliDi(p: Nucleo) {
  const { indice } = p,
    tutte = p.gestione.tutte();
  return {
    tutte,
    lacune: indice.daCompletare(
      (n) => p.qui.senzaNumeri(n),
      (n) => p.avventure.isolate(n),
    ),
    nominate: indice.daScrivere().map((d) => d.nome),
    date: p.tempo.dubbi(),
    citate: tutte.filter((s) => s.citate),
    copie: p.integrita.copie(),
    rotte: p.integrita.rotte,
  };
}
type Controlli = ReturnType<typeof controlliDi>;

/** Selezione corrente. Al completamento di un controllo, o se il filtro non esiste più, torna all'elenco completo. */
function valida(p: Nucleo, scelta: Scelta, c: Controlli): Scelta {
  const esiste = {
    tutte: () => true,
    tipo: (s: Scelta & { che: "tipo" }) => !!p.config.tipo(s.id),
    controllo: (s: Scelta & { che: "controllo" }) => c.lacune.some((l) => l.titolo === s.titolo),
    filtro: (s: Scelta & { che: "filtro" }) => !s.nome || p.elenchi.salvati.some((x) => x.nome === s.nome),
    nominate: () => c.nominate.length > 0,
    citate: () => c.citate.length > 0,
    date: () => c.date.length > 0,
    copie: () => c.copie.length > 0,
    rotte: () => c.rotte.length > 0,
  } satisfies { [K in Scelta["che"]]: (s: Extract<Scelta, { che: K }>) => boolean };
  return (esiste[scelta.che] as (s: Scelta) => boolean)(scelta) ? scelta : { che: "tutte" };
}

type PropsVoce = {
  s: Scelta;
  scelta: Scelta;
  scegli: (s: Scelta) => void;
  icona: string;
  nome: string;
  quante?: number;
  barra?: number;
  colore?: string;
};
/** Voce del menu laterale, con il numero di note e l'eventuale avanzamento. */
function Ramo({ s, scelta, scegli, icona, nome, quante, barra, colore }: PropsVoce) {
  return (
    <button
      class="gdr-lieve gdr-ramo-gestione"
      aria-pressed={uguale(s, scelta)}
      style={colore && { "--gdr-tinta": `var(--color-${colore})` }}
      onClick={() => scegli(s)}
    >
      <Icona nome={icona} /> <span>{nome}</span> {quante !== undefined && <small>{quante}</small>}
      {barra !== undefined && !!quante && <Barra quanto={barra} nome={nome} />}
    </button>
  );
}

/** Nome plurale di un tipo, ricavato dalla cartella. */
const alPlurale = (t: Tipo) => t.cartella.split("/").pop()!;

type PropsMenu = { p: Nucleo; c: Controlli; scelta: Scelta; scegli: (s: Scelta) => void };
/** Menu laterale: filtri, tipi per famiglia e controlli. */
function MenuLaterale({ p, c, scelta, scegli }: PropsMenu) {
  const { tutte, lacune, nominate, date, citate, copie, rotte } = c,
    { elenchi, gestione } = p,
    comuni = { scelta, scegli },
    tipi = gestione.tipi();
  const famiglie = [...new Set(tipi.map((t) => t.famiglia))].filter(
    (f) => !p.senzaTavolo || f !== TAVOLO || tutte.some((s) => p.config.tipo(s.nota.tipo)?.famiglia === f),
  );
  const controlli: Omit<PropsVoce, keyof typeof comuni>[] = [
    { s: { che: "rotte" }, icona: "file-warning", nome: "Proprietà illeggibili", quante: rotte.length },
    { s: { che: "copie" }, icona: "files", nome: "Copie in conflitto", quante: copie.length },
    { s: { che: "nominate" }, icona: "file-question", nome: "Nominate, da creare", quante: nominate.length },
    { s: { che: "citate" }, icona: "link", nome: "Citate, da collegare", quante: citate.length },
    { s: { che: "date" }, icona: "calendar-x", nome: "Date da verificare", quante: date.length },
    ...lacune.map((l) => ({
      s: { che: "controllo" as const, titolo: l.titolo },
      icona: "circle-dashed",
      nome: l.titolo,
      quante: l.note.length,
    })),
  ];
  const daMostrare = controlli.filter((x) => x.quante);
  return (
    <nav class="gdr-colonna-tipi" aria-label="Tipi di nota e controlli">
      <Ramo
        {...comuni}
        s={{ che: "tutte" }}
        icona="layers"
        nome="Tutte le note"
        quante={tutte.length}
        barra={media(tutte)}
      />
      <section>
        <h2>Filtri</h2>
        {elenchi.salvati.map((x) => (
          <Ramo
            key={x.nome}
            {...comuni}
            s={{ che: "filtro", nome: x.nome }}
            icona="list-filter"
            nome={x.nome}
            quante={elenchi.note(x.filtro).length}
          />
        ))}
        <Ramo {...comuni} s={{ che: "filtro", nome: "" }} icona="plus" nome="Nuovo filtro" />
      </section>
      {famiglie.map((f) => (
        <section key={f}>
          <h2>{f}</h2>
          {tipi
            .filter((t) => t.famiglia === f)
            .map((t) => {
              const sue = tutte.filter((s) => s.nota.tipo === t.id);
              return (
                <Ramo
                  key={t.id}
                  {...comuni}
                  s={{ che: "tipo", id: t.id }}
                  icona={t.icona}
                  nome={alPlurale(t)}
                  quante={sue.length}
                  barra={media(sue)}
                  colore={t.scheda.colore}
                />
              );
            })}
        </section>
      ))}
      {daMostrare.length > 0 && (
        <section>
          <h2>Controlli</h2>
          {daMostrare.map((x) => (
            <Ramo key={x.nome} {...comuni} {...x} />
          ))}
        </section>
      )}
    </nav>
  );
}

type PropsContenuto = PropsMenu & { aperta: Nota | null; apri: (path: string) => void };
/** Colonne centrali, secondo la selezione del menu. */
function Contenuto({ p, c, scelta, scegli, aperta, apri }: PropsContenuto) {
  const { gestione, indice } = p;
  switch (scelta.che) {
    case "nominate":
      return <Nominate p={p} nomi={c.nominate} apri={apri} />;
    case "citate":
      return <DaCollegare p={p} note={c.citate.map((s) => s.nota)} apri={apri} />;
    case "rotte":
      return <Rotte p={p} />;
    case "copie":
      return <Copie p={p} copie={c.copie} />;
    case "filtro":
      return <Filtrate key={scelta.nome} p={p} nome={scelta.nome} vai={scegli} />;
    case "date":
      return <DateDubbie p={p} dubbi={c.date} />;
  }
  const tipo = scelta.che === "tipo" ? p.config.tipo(scelta.id) : undefined;
  let stati = c.tutte;
  if (tipo) stati = stati.filter((s) => s.nota.tipo === tipo.id);
  if (scelta.che === "controllo")
    stati = (c.lacune.find((l) => l.titolo === scelta.titolo)?.note ?? []).flatMap((n) => {
      const x = indice.nota(n.file.path);
      return x ? [gestione.di(x)] : [];
    });
  return (
    <Elenco
      key={JSON.stringify(scelta)}
      p={p}
      stati={stati}
      tipo={tipo}
      titolo={scelta.che === "controllo" ? scelta.titolo : tipo ? alPlurale(tipo) : "Tutte le note"}
      controllo={scelta.che === "controllo"}
      aperta={aperta}
      apri={apri}
      filtra={() => {
        gestione.bozze.set("", p.elenchi.nuovo(tipo?.id ?? ""));
        scegli({ che: "filtro", nome: "" });
      }}
    />
  );
}

function Gestione({ p }: { p: Nucleo }) {
  useMondo(p);
  const { gestione, indice } = p,
    c = controlliDi(p);
  const [, ridisegna] = useState(0),
    griglia = useRef<HTMLDivElement>(null),
    ultima = useRef("");
  // Con le colonne impilate, scorre alla selezione.
  const porta = (dove: string) =>
    window.requestAnimationFrame(() => {
      const g = griglia.current;
      if (!g || getComputedStyle(g).getPropertyValue("--gdr-affiancate").trim() === "1") return;
      g.querySelector(dove)?.scrollIntoView({ block: "start" });
    });
  useEffect(() => {
    if (gestione.arrivi) porta(gestione.nota ? ".gdr-colonna-scheda" : ".gdr-colonna-note");
  }, [gestione.arrivi]);
  const scegli = (scelta: Scelta) => {
    gestione.scelta = scelta;
    gestione.nota = "";
    ridisegna((n) => n + 1);
    porta(".gdr-colonna-note");
  };
  const apri = (path: string) => {
    if (gestione.nota) ultima.current = gestione.nota;
    gestione.nota = path;
    ridisegna((n) => n + 1);
    porta(path ? ".gdr-colonna-scheda" : `[data-nota="${CSS.escape(ultima.current)}"]`);
  };
  const nota = gestione.nota ? indice.nota(gestione.nota) : null,
    comuni = { p, c, scelta: valida(p, gestione.scelta, c), scegli },
    finite = c.tutte.filter((s) => s.quanto === 100).length;
  return (
    <div class="gdr">
      <div class={`gdr-gestione ${nota ? "gdr-con-nota" : ""}`} ref={griglia}>
        <header class="gdr-testa">
          <h1>{p.dati.mondo || "Il mondo"}</h1>
          <p class="gdr-piano">
            {c.tutte.length === 1 ? "Una nota" : `${c.tutte.length} note`}, {finite}{" "}
            {finite === 1 ? "completa" : "complete"}. Completezza media {media(c.tutte)}%.
          </p>
          <div class="gdr-riga">
            <button onClick={() => new FinestraGenera(p).open()}>
              <Icona nome="sparkles" /> Generatori
            </button>
            <button onClick={() => void p.apriHome()}>
              <Icona nome="house" /> Home
            </button>
          </div>
        </header>
        <MenuLaterale {...comuni} />
        <main>
          <Contenuto {...comuni} aperta={nota} apri={apri} />
        </main>
      </div>
    </div>
  );
}
