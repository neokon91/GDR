/** @file Mappa a esagoni, per la preparazione e per il gioco. */
import { Notice } from "obsidian";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { leggiData } from "../cuore/calendario";
import {
  cE,
  COLORI,
  distanza,
  GIORNATA,
  id,
  LETTERE,
  muto,
  PASSI,
  posto,
  TERRENI,
  terrenoDi,
  vicini,
  VUOTA,
  type Esagoni as Griglia,
  type Lettera,
  type Passo,
} from "../cuore/esagoni";
import { aggiungi, intera, senza } from "../cuore/percorsi";
import { numero, testo, type Dati } from "../cuore/valori";
import { FinestraAccampamento } from "../finestre/accampamento";
import { Conferma } from "../finestre/conferma";
import type Nucleo from "../main";
import { scriviOre, type Linea } from "../servizi/esagoni";
import type { Nota } from "../servizi/indice";
import {
  AltreAzioni,
  BloccoRotto,
  BottoneAnnulla,
  ConLink,
  Icona,
  LinkNota,
  useMondo,
  useNome,
  type AltraAzione,
} from "./comuni";
import { SceltaAnno } from "./in-data";
import { useLink } from "./link";
import { Terreno } from "./viaggio";

/** Stato della vista, conservato alla ricostruzione del blocco. */
type Colore = Lettera | typeof VUOTA | Linea;
type Uso = { modo: Modo; scelto: string; colore: Colore; data?: string; raggio?: number };
const LINEE: [Linea, string, string][] = [
  ["fiumi", "waves", "Fiume"],
  ["vie", "route", "Strada"],
  ["gomma", "eraser", "Cancella linee"],
];
const eLinea = (c: Colore): c is Linea => LINEE.some(([k]) => k === c);
const usi = new Map<string, Uso>(),
  dove = new Map<string, { qui: string; x: number; y: number }>();

type PropsMappa = {
  p: Nucleo;
  nota: Nota;
  g: Griglia;
  scelto: string;
  scegli: (i: string) => void;
  attorno?: number;
  /** Esagoni interessati dal trascinamento in corso. */
  dipinto?: (quali: string[]) => void;
  colore?: Colore;
  territori?: Map<string, string>;
};
const FRECCE: Record<string, (c: number, r: number) => [number, number]> = {
  ArrowLeft: (c, r) => [c - 1, r],
  ArrowRight: (c, r) => [c + 1, r],
  ArrowUp: (c, r) => [c, r - 1],
  ArrowDown: (c, r) => [c, r + 1],
};
function Mappa({ p, nota, g, scelto, scegli, attorno, dipinto, colore, territori }: PropsMappa) {
  const [bozza, setBozza] = useState<Set<string>>(new Set()),
    preso = useRef<Set<string> | null>(null);
  // L'anteprima è immediata; la scrittura avviene al termine.
  const vista = useMemo(() => {
    if (!bozza.size || !colore) return g;
    if (colore === "gomma") {
      const si = (i: string) => bozza.has(i);
      return { ...g, fiumi: senza(g.fiumi, si), vie: senza(g.vie, si) };
    }
    if (eLinea(colore)) return { ...g, [colore]: aggiungi(g[colore], intera(g, [...bozza])) };
    const terreno = new Map(g.terreno);
    for (const i of bozza)
      if (colore === VUOTA) terreno.delete(i);
      else terreno.set(i, colore);
    return { ...g, terreno };
  }, [g, bozza, colore]);
  useEffect(() => setBozza(new Set()), [g]);
  const centro = scelto || g.qui,
    el = useRef<HTMLDivElement>(null),
    chiave = nota.file.path;
  // Se la mappa eccede il riquadro, parte dalla posizione del gruppo.
  useEffect(() => {
    const r = el.current,
      q = r?.querySelector(`[data-id="${g.qui || id(g.colonne >> 1, g.righe >> 1)}"]`);
    if (!r || !q || attorno) return;
    const s = dove.get(chiave);
    if (s?.qui === g.qui) return r.scrollTo(s.x, s.y);
    const a = r.getBoundingClientRect(),
      b = q.getBoundingClientRect();
    r.scrollBy(b.x + b.width / 2 - a.x - a.width / 2, b.y + b.height / 2 - a.y - a.height / 2);
  }, [g.qui]);
  const svg = p.esagoni.disegna(nota, vista, {
    per: "master",
    scelto,
    ...(territori && { territori }),
    ...(attorno && g.qui && { attorno: { di: g.qui, passi: attorno } }),
  });
  const [chiama, nome] = useNome(`Mappa a esagoni di ${nota.nome}. Le frecce spostano la scelta.`);
  const chi = (e: Event, x?: number, y?: number) => {
    const el =
      x === undefined || y === undefined
        ? (e.target as Element)
        : (e.currentTarget as Element).ownerDocument.elementFromPoint(x, y);
    return el?.closest<SVGGElement>("[data-id]")?.dataset.id ?? "";
  };
  const passa = (e: PointerEvent) => {
    const i = chi(e, e.clientX, e.clientY);
    if (!preso.current || !i || preso.current.has(i)) return;
    preso.current.add(i);
    setBozza(new Set(preso.current));
  };
  const lascia = () => {
    if (preso.current?.size) dipinto?.([...preso.current]);
    preso.current = null;
  };
  return (
    <>
      {nome}
      <div
        ref={el}
        class={`gdr-esagoni-mappa ${dipinto ? "gdr-si-dipinge" : ""} ${attorno ? "gdr-attorno" : ""}`}
        onScroll={(e) =>
          !attorno && dove.set(chiave, { qui: g.qui, x: e.currentTarget.scrollLeft, y: e.currentTarget.scrollTop })
        }
        tabIndex={0}
        role="application"
        {...chiama}
        onClick={(e) => {
          const i = !dipinto && chi(e);
          if (i) scegli(i);
        }}
        onPointerDown={(e) => {
          if (!dipinto || e.button) return;
          preso.current = new Set();
          passa(e);
        }}
        onPointerMove={passa}
        onPointerUp={lascia}
        onPointerLeave={lascia}
        onPointerCancel={lascia}
        onKeyDown={(e) => {
          const f = FRECCE[e.key];
          if (!f) return;
          e.preventDefault();
          const i = id(...f(...posto(centro || id(0, 0))));
          if (cE(g, i)) scegli(i);
        }}
        dangerouslySetInnerHTML={{ __html: muto(svg) }}
      />
    </>
  );
}

/** Dettagli di un esagono e percorso per raggiungerlo. */
function Dettaglio(props: {
  p: Nucleo;
  nota: Nota;
  g: Griglia;
  i: string;
  prendi?: (t: string) => void;
  breve?: boolean;
  /** Controllo territoriale nella vista politica. */
  di?: Nota | null;
}) {
  const { p, nota, g, i, prendi, breve, di } = props,
    c = g.caselle.get(i),
    luogo = p.esagoni.luogo(nota, g, i),
    t = terrenoDi(g.terreno.get(i) ?? ""),
    quanto = p.esagoni.quanto(g, i),
    qui = g.qui === i,
    lontano = g.qui ? distanza(g.qui, i) : 0,
    r = useRef<HTMLTextAreaElement>(null);
  useLink(p, r);
  const suggerisci = () => {
    const x = p.qui.genera(p.qui.generatori.find((y) => y.id === "scoperta")!);
    void p.esagoni.casella(nota, g, i, { testo: [c?.testo, x.campi.in_breve].filter(Boolean).join(" ") });
  };
  return (
    <div class="gdr-esagono">
      <div class="gdr-testa">
        <b>
          {i} {t && <span class="gdr-piano">{t}</span>} {luogo && <LinkNota p={p} nota={luogo} da={nota.file.path} />}
        </b>
        {g.qui ? (
          <small class="gdr-piano">
            {qui
              ? "Il gruppo è qui"
              : `${lontano === 1 ? "Un esagono" : `${lontano} esagoni`}, ${scriviOre(quanto)} di marcia`}
          </small>
        ) : null}
      </div>
      {di && (
        <span>
          <span class="gdr-piano">Territorio:</span> <LinkNota p={p} nota={di} da={nota.file.path} />
        </span>
      )}
      {breve
        ? c?.testo && (
            <p>
              <ConLink p={p} testo={c.testo} da={nota.file.path} />
            </p>
          )
        : null}
      {!breve && (
        <textarea
          key={i + (c?.testo ?? "")}
          ref={r}
          rows={2}
          aria-label={`Che cosa c'è nell'esagono ${i}`}
          placeholder="Contenuto dell'esagono: elementi visibili ed elementi da scoprire"
          defaultValue={c?.testo ?? ""}
          onChange={(e) => void p.esagoni.casella(nota, g, i, { testo: e.currentTarget.value.trim() })}
        />
      )}
      <div class="gdr-riga">
        {!qui && (
          <button class="mod-cta gdr-piccolo" onClick={() => void p.esagoni.vai(nota, g, i, prendi)}>
            <Icona nome="footprints" /> {g.qui ? "Sposta qui il gruppo" : "Il gruppo parte da qui"}
          </button>
        )}
        {!breve && (
          <>
            {luogo ? (
              <button
                class="gdr-piccolo"
                onClick={() => void p.esagoni.casella(nota, g, i, { luogo: "" })}
                title="La nota del luogo resta"
              >
                <Icona nome="unlink" /> Scollega il luogo
              </button>
            ) : (
              <button class="gdr-piccolo" onClick={() => p.esagoni.scegliLuogo(nota, g, i)}>
                <Icona nome="map-pin" /> Aggiungi un luogo
              </button>
            )}
            <button class="gdr-piccolo" title="Genera una scoperta, modificabile" onClick={suggerisci}>
              <Icona nome="dices" /> Suggerisci
            </button>
            <label>
              <input
                type="checkbox"
                checked={g.visti.has(i)}
                onChange={(e) => void p.esagoni.esplorato(nota, g, i, e.currentTarget.checked)}
              />{" "}
              Esplorato
            </label>
          </>
        )}
      </div>
    </div>
  );
}

/** Ore di marcia, andatura e limite giornaliero. */
function Marcia({ p, nota, g }: { p: Nucleo; nota: Nota; g: Griglia }) {
  if (!g.qui) return null;
  const troppo = g.ore > GIORNATA,
    fatica = p.config.modulo?.regole.viaggio.fatica;
  return (
    <>
      <div class="gdr-riga">
        <span class={troppo ? "gdr-errore" : ""}>
          <Icona nome="clock" /> Oggi: {g.ore ? `${scriviOre(g.ore)} su ${GIORNATA}` : "ancora fermi"}
        </span>
        <label>
          <span class="gdr-piano">Passo</span>{" "}
          <select
            class="dropdown"
            aria-label="Passo del gruppo"
            value={g.passo}
            onChange={(e) => void p.esagoni.passo(nota, g, e.currentTarget.value as Passo)}
          >
            {PASSI.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {g.ore > 0 && (
          <button class="gdr-piccolo" onClick={() => new FinestraAccampamento(p).open()}>
            <Icona nome="tent" /> Accampatevi
          </button>
        )}
      </div>
      {troppo && <p class="gdr-piano">{fatica || "Superata una giornata di marcia: il gruppo è affaticato."}</p>}
    </>
  );
}

type Modo = "esplora" | "politica" | "terreno" | "misure";
/** Raggio predefinito del controllo intorno a un luogo. */
const RAGGIO = 2,
  RAGGI = [0, 1, 2, 3, 5, 8];
/** Controllo territoriale nell'anno selezionato. */
function Politica(props: {
  p: Nucleo;
  chi: { nota: Nota; colore: string; luoghi: number }[];
  anni: number[];
  quando: string;
  vai: (x: string) => void;
  raggio: number;
  estendi: (r: number) => void;
}) {
  const { p, chi, anni, quando, vai, raggio, estendi } = props,
    c = p.config.calendario,
    data = leggiData(c, quando),
    [min = 0, max = 0] = anni;
  return (
    <>
      {anni.length > 0 && (
        <SceltaAnno
          scritta={quando}
          vai={vai}
          anno={data ? Math.floor(data.giorno / c.anno) : max}
          min={min}
          max={max}
        />
      )}
      {quando && !data && (
        <p class="gdr-errore">Data non riconosciuta dal calendario: è mostrata la situazione attuale.</p>
      )}
      <div class="gdr-riga">
        <ul class="gdr-poteri">
          {chi.map((x) => (
            <li key={x.nota.file.path} class={x.luoghi ? "" : "gdr-senza-luoghi"}>
              <i style={{ background: x.colore }} />
              <LinkNota p={p} nota={x.nota} />
              <small class="gdr-piano">
                {x.luoghi > 1 ? `${x.luoghi} luoghi` : x.luoghi ? "1 luogo" : "nessun luogo"}
              </small>
            </li>
          ))}
        </ul>
        <label title="Esagoni attorno a ogni luogo controllato. Dove due territori si incontrano il confine è a metà">
          <span class="gdr-piano">Estensione</span>{" "}
          <select
            class="dropdown"
            aria-label="Estensione dei territori"
            value={String(raggio)}
            onChange={(e) => estendi(Number(e.currentTarget.value))}
          >
            {RAGGI.map((x) => (
              <option key={x} value={String(x)}>
                {x === 0 ? "solo i luoghi" : x === 1 ? "1 esagono" : `${x} esagoni`}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
type Contesto = { p: Nucleo; nota: Nota; g: Griglia };
type PropsTavolozza = Contesto & { colore: Uso["colore"]; setColore: (colore: Uso["colore"]) => void };
/** Terreni, strade e fiumi da disegnare sulla mappa. */
function Tavolozza({ p, nota, g, colore, setColore }: PropsTavolozza) {
  const caselle = g.colonne * g.righe,
    vuote = caselle - g.terreno.size;
  return (
    <div class="gdr-riga gdr-tavolozza">
      {[...LETTERE, VUOTA].map((l) => (
        <button
          key={l}
          class="gdr-piccolo"
          aria-pressed={colore === l}
          onClick={() => setColore(l as Lettera)}
          style={{ "--gdr-terreno": COLORI[l as Lettera] ?? "transparent" }}
        >
          <i /> {l === VUOTA ? "cancella" : TERRENI[l as Lettera]}
        </button>
      ))}
      {vuote > 0 && (
        <button class="gdr-piccolo" onClick={() => void p.esagoni.riempi(nota, g)}>
          <Icona nome="dices" /> Riempi {vuote === caselle ? "tutto" : "il resto"} a caso
        </button>
      )}
      <small class="gdr-piano">Selezionare un terreno e trascinare sulla mappa.</small>
      <div class="gdr-riga">
        {LINEE.map(([k, icona, nome]) => (
          <button key={k} class="gdr-piccolo" aria-pressed={colore === k} onClick={() => setColore(k)}>
            <Icona nome={icona} /> {nome}
          </button>
        ))}
        {!g.fiumi.length && g.terreno.size > 0 && (
          <button class="gdr-piccolo" onClick={() => void p.esagoni.scorri(nota, g)}>
            <Icona nome="dices" /> Fiumi a caso
          </button>
        )}
        {p.esagoni.abitati(nota, g).length > 1 && (
          <button
            class="gdr-piccolo"
            title="Una strada fra i luoghi della mappa, per il terreno più facile"
            onClick={() => void p.esagoni.unisci(nota, g)}
          >
            <Icona nome="waypoints" /> Collega i luoghi
          </button>
        )}
      </div>
    </div>
  );
}

/** Azioni secondarie della mappa. `misure`: la finestra delle dimensioni è aperta. */
function azioniDellaMappa({ p, nota, g }: Contesto, misure: boolean, apriMisure: () => void): AltraAzione[] {
  const tutte: (AltraAzione & { se: unknown })[] = [
    {
      se: !p.platea.mostrata(nota, "esagoni"),
      icona: "monitor",
      titolo: "Mostra ai giocatori",
      sotto: "Solo gli esagoni esplorati e i luoghi pubblicati",
      fai: () => void p.platea.mostra(nota, "esagoni"),
    },
    {
      se: true,
      icona: p.invia.condivide ? "share-2" : "copy",
      titolo: p.invia.condivide ? "Condividi" : "Copia come immagine",
      sotto: "La mappa dei giocatori, per la chat",
      fai: () => void p.invia.esagoni(nota),
    },
    {
      se: p.atlas.api && !testo(nota.fm.mappa),
      icona: "map",
      titolo: "Porta in Atlas",
      sotto: "Terreno e luoghi, con la griglia a esagoni",
      fai: () => void p.esagoni.inAtlas(nota, g),
    },
    {
      se: p.atlas.api && p.esagoni.scena(nota),
      icona: "cloud-fog",
      titolo: "Aggiorna la nebbia in Atlas",
      sotto: "Scopre gli esagoni esplorati",
      fai: () => void p.esagoni.nebbia(nota, g),
    },
    {
      se: g.terreno.size,
      icona: "sparkles",
      titolo: "Popola la regione",
      sotto: "Una scoperta in un esagono vuoto su tre",
      fai: () => popola(p, nota, g),
    },
    {
      se: true,
      icona: "settings-2",
      titolo: "Dimensioni",
      sotto: "Colonne, righe, chilometri per esagono",
      attiva: misure,
      fai: apriMisure,
    },
  ];
  return tutte.filter((a) => a.se).map(({ se: _, ...azione }) => azione);
}

/** Mappa nella nota della regione. */
export function Esagoni({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  const [uso, setUso] = useState<Uso>(usi.get(path) ?? { modo: "esplora", scelto: "", colore: "f" }),
    { modo, scelto, colore } = uso;
  const usa = (x: Partial<Uso>) =>
      setUso((ora) => {
        usi.set(path, { ...ora, ...x });
        return usi.get(path)!;
      }),
    setModo = (modo: Modo) => usa({ modo }),
    setScelto = (scelto: string) => usa({ scelto, modo: modo === "politica" ? modo : "esplora" }),
    setColore = (colore: Uso["colore"]) => usa({ colore });
  const nota = p.indice.nota(path),
    attiva = p.campagne.attiva()?.file.path,
    g = useMemo(() => p.esagoni.daDati(dati), [dati, attiva]);
  if (errore) return <BloccoRotto errore={errore} />;
  if (!nota) return null;
  if (!g) return <p class="gdr-piano">Mappa vuota: mancano le righe del terreno.</p>;
  const mostrati = p.platea.mostrata(nota, "esagoni");
  const politica = modo === "politica",
    poteri = p.esagoni.poteri(nota, g),
    quando = uso.data ?? p.dati.oggi,
    raggio = uso.raggio ?? RAGGIO,
    data = leggiData(p.config.calendario, quando),
    chi = politica ? p.esagoni.politica(nota, g, data, raggio) : null;
  const linguetta = (k: Modo, icona: string, nome: string) => (
    <button class="gdr-piccolo" aria-pressed={modo === k} onClick={() => setModo(modo === k ? "esplora" : k)}>
      <Icona nome={icona} /> {nome}
    </button>
  );
  const altre = azioniDellaMappa({ p, nota, g }, modo === "misure", () =>
    setModo(modo === "misure" ? "esplora" : "misure"),
  );
  return (
    <div class="gdr gdr-esagoni">
      <div class="gdr-testa">
        <h2 class="gdr-titolo">Mappa a esagoni</h2>
        <span class="gdr-piano">
          {g.km} km per esagono, esplorati {g.visti.size} di {g.colonne * g.righe}
        </span>
        <span class="gdr-riga">
          <BottoneAnnulla p={p} path={path} />
          {(poteri.length > 0 || politica) && linguetta("politica", "flag", "Politica")}
          {linguetta("terreno", "paintbrush", "Terreno")}
          <AltreAzioni voci={altre} />
        </span>
      </div>
      {modo === "terreno" && <Tavolozza p={p} nota={nota} g={g} colore={colore} setColore={setColore} />}
      {chi && (
        <Politica
          p={p}
          chi={chi.chi}
          anni={p.esagoni.anni(nota, g)}
          quando={quando}
          vai={(data) => usa({ data })}
          raggio={raggio}
          estendi={(raggio) => usa({ raggio })}
        />
      )}
      {modo === "misure" && <Misure p={p} nota={nota} g={g} fatto={() => setModo("esplora")} />}
      <Mappa
        p={p}
        nota={nota}
        g={g}
        scelto={modo === "esplora" || politica ? scelto : ""}
        {...(chi && { territori: chi.territori })}
        scegli={setScelto}
        {...(modo === "terreno" && {
          dipinto: (q: string[]) =>
            void (eLinea(colore) ? p.esagoni.traccia(nota, g, q, colore) : p.esagoni.dipingi(nota, g, q, colore)),
          colore,
        })}
      />
      {(modo === "esplora" || (politica && scelto)) &&
        (scelto && cE(g, scelto) ? (
          <Dettaglio key={scelto} p={p} nota={nota} g={g} i={scelto} di={chi?.di(scelto) ?? null} />
        ) : (
          <p class="gdr-piano">Selezionare un esagono per descriverlo, aggiungere un luogo o spostare il gruppo.</p>
        ))}
      <Marcia p={p} nota={nota} g={g} />
      {mostrati && (
        <button class="gdr-piccolo gdr-inizio" aria-pressed="true" onClick={() => p.platea.togli()}>
          <Icona nome="monitor-off" /> Rimuovi dallo schermo
        </button>
      )}
    </div>
  );
}

function popola(p: Nucleo, nota: Nota, g: Griglia) {
  const quali = p.esagoni.daPopolare(g);
  if (!quali.length) return void new Notice("Non ci sono esagoni vuoti da riempire.");
  new Conferma(
    p.app,
    "Popolare la regione?",
    [
      `Verrà aggiunta una scoperta in ${quali.length === 1 ? "un esagono" : `${quali.length} esagoni`}. I testi esistenti restano invariati. L'operazione è annullabile.`,
    ],
    "Popola",
    () => void p.esagoni.popola(nota, g, quali),
  ).open();
}
function Misure({ p, nota, g, fatto }: { p: Nucleo; nota: Nota; g: Griglia; fatto: () => void }) {
  const [colonne, setColonne] = useState(String(g.colonne)),
    [righe, setRighe] = useState(String(g.righe)),
    [km, setKm] = useState(String(g.km));
  const [c, r] = [colonne, righe].map((x) => Math.max(1, Math.min(40, Math.floor(numero(x) ?? 1)))) as [number, number],
    k = Math.max(0.1, numero(km) ?? g.km);
  const applica = () => {
    const persi = p.esagoni.fuori(g, c, r),
      fai = () => void p.esagoni.misura(nota, g, c, r, k).then(fatto);
    if (!persi) return fai();
    new Conferma(
      p.app,
      "Rimpicciolire la mappa?",
      [`Andranno persi i testi e l'esplorazione di ${persi === 1 ? "un esagono" : `${persi} esagoni`}.`],
      "Rimpicciolisci",
      fai,
    ).open();
  };
  return (
    <div class="gdr-riga">
      <Numero nome="Colonne" v={colonne} metti={setColonne} />
      <Numero nome="Righe" v={righe} metti={setRighe} />
      <Numero nome="Km per esagono" v={km} metti={setKm} />
      <button class="mod-cta gdr-piccolo" onClick={applica}>
        Applica
      </button>
      <button
        class="gdr-lieve gdr-piccolo"
        onClick={() =>
          new Conferma(
            p.app,
            "Rimuovere la mappa a esagoni?",
            ["Il terreno e i testi degli esagoni saranno eliminati. Le note dei luoghi restano."],
            "Rimuovi",
            () => {
              usi.delete(nota.file.path);
              dove.delete(nota.file.path);
              void p.esagoni.togli(nota);
            },
          ).open()
        }
      >
        Rimuovi la mappa
      </button>
    </div>
  );
}
export function Numero({ nome, v, metti }: { nome: string; v: string; metti: (v: string) => void }) {
  return (
    <label class="gdr-numero-scelta">
      <small class="gdr-piano">{nome}</small>
      <input type="number" min={1} inputMode="decimal" value={v} onInput={(e) => metti(e.currentTarget.value)} />
    </label>
  );
}

/** Mappa durante la sessione, centrata sul gruppo. Il primo tocco seleziona, il secondo sposta. */
export function EsagoniQui({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const giro = useMondo(p),
    nota = p.esagoni.attiva(),
    [g, setG] = useState<Griglia | null>(null),
    [scelto, setScelto] = useState("");
  useEffect(() => {
    let vivo = true;
    if (nota) void p.esagoni.leggi(nota).then((x) => vivo && setG(x));
    else setG(null);
    return () => void (vivo = false);
  }, [nota?.file.path, giro]);
  if (!nota || !g) return null;
  if (!g.qui)
    return (
      <p class="gdr-piano">
        <LinkNota p={p} nota={nota} /> ha una mappa a esagoni: aprirla e indicare la posizione iniziale del gruppo.
      </p>
    );
  const i = scelto && vicini(g, g.qui).concat(g.qui).includes(scelto) ? scelto : g.qui;
  return (
    <div class="gdr-esagoni gdr-esagoni-qui">
      <Mappa p={p} nota={nota} g={g} scelto={i === g.qui ? "" : i} scegli={setScelto} attorno={ATTORNO} />
      <div>
        <Dettaglio p={p} nota={nota} g={g} i={i} breve {...(prendi && { prendi })} />
        <Terreno p={p} qui={terrenoDi(g.terreno.get(i) ?? "")} />
        <Marcia p={p} nota={nota} g={g} />
        <small class="gdr-piano">
          Mappa intera in <LinkNota p={p} nota={nota} />
        </small>
      </div>
    </div>
  );
}
const ATTORNO = 2;
