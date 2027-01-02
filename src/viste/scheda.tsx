/** @file Composizione della scheda di una nota. */
import { Platform, type TFile } from "obsidian";
import { useEffect, useState } from "preact/hooks";
import {
  aParte,
  cheCose,
  chiaveLegame,
  destinazione,
  diBase,
  riguarda,
  type Campo,
  type Linguetta,
  type Tipo,
} from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import { FinestraCompila } from "../finestre/compila";
import { daCompletare, FinestraCompleta } from "../finestre/genera";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Tracce } from "./aggiunte";
import { azioniDella } from "./azioni-scheda";
import { Campi } from "./campi";
import { PiantaCitta } from "./citta";
import { AltreAzioni, BottoneAnnulla, DateDubbie, Icona, useMondo, type AltraAzione } from "./comuni";
import { Documento } from "./documento";
import { Gioco } from "./gioco";
import { Citate, Legami, Nominate } from "./legami";
import { Lettura } from "./lettura";
import { inAlto, scritto } from "./lettura-campi";
import { Linguette } from "./linguette";
import { Mappa } from "./mappa";
import { Pannelli } from "./meccaniche";
import { LeggiOrologio, SchedaOrologio } from "./orologio";
import { Mostrata, perIGiocatori } from "./platea";
import { Ricordi } from "./ricordi";
import { Riparo } from "./riparo";
import { SenzaTipo } from "./senza-tipo";
import { Svela } from "./svela";
import { Tavolo } from "./tavolo";
import { AggiungiQui, daChiedere, DaQuesteParti } from "./voce";

const vestito = (p: Nucleo, id: string) => {
  const t = p.config.tipo(id);
  return t && p.campagne.vesti(t);
};
/** Indica se la nota contiene il blocco finale, che nelle voci raccoglie gli elementi secondari. */
function useSotto(p: Nucleo, path: string, giro: number): boolean {
  const [si, setSi] = useState(true);
  useEffect(() => {
    const f = p.note.file(path);
    if (f) void p.app.vault.cachedRead(f).then((t) => setSi(t.includes("```gdr-legami")));
  }, [path, giro]);
  return si;
}
/** Blocco finale: approfondimenti nelle voci, collegamenti negli altri tipi. */
export function Fondo({ p, path }: { p: Nucleo; path: string }) {
  const giro = useMondo(p);
  const nota = p.indice.nota(path),
    tipo = nota && vestito(p, nota.tipo);
  if (!nota || !tipo) return <Legami p={p} path={path} />;
  if (!tipo.voce)
    return (
      <Legami p={p} path={path}>
        <AggiungiQui p={p} nota={nota} tipo={tipo} mostra="proposte" />
      </Legami>
    );
  return <Aperta key={tipo.id} p={p} nota={nota} tipo={tipo} giro={giro} dove="sotto" />;
}

export function Scheda({ p, path }: { p: Nucleo; path: string }) {
  const giro = useMondo(p);
  const sotto = useSotto(p, path, giro);
  const nota = p.indice.nota(path),
    tipo = nota && vestito(p, nota.tipo);
  if (!nota || !tipo) return <SenzaTipo p={p} path={path} />;
  return (
    <Aperta key={tipo.id} p={p} nota={nota} tipo={tipo} giro={giro} dove={tipo.voce && sotto ? "sopra" : undefined} />
  );
}

const LEGAMI = "Collegamenti";
type Posizione = "sopra" | "sotto";
type Props = { p: Nucleo; nota: Nota; tipo: Tipo; giro: number; dove?: Posizione };

/** Modifica della scheda intera: sul desktop nella nota, su telefono e tablet in una finestra. */
function useCompila({ p, nota, tipo, dove }: Props): [boolean, () => void] {
  const { path } = nota.file;
  const nuova = () =>
    !tipo.campi.some((c) => c.chiave !== "genere" && !(c.chiave in tipo.nasce) && scritto(c, nota.fm));
  // Una nuova voce mostra le domande iniziali invece dei campi.
  const [compila, setCompila] = useState(
    () => !Platform.isMobile && (p.schermo.compila.has(path) || (!dove && nuova())),
  );
  const cambia = () => {
    if (Platform.isMobile) return new FinestraCompila(p, path).open();
    if (compila) p.schermo.compila.delete(path);
    else p.schermo.compila.add(path);
    setCompila(!compila);
  };
  return [compila, cambia];
}

/** Linguetta aperta; la stringa vuota indica la Panoramica. La selezione è conservata fino alla chiusura di Obsidian. */
function useLinguetta(p: Nucleo, path: string): [string, (titolo: string) => void] {
  const [aperta, setAperta] = useState(p.schermo.linguette.get(path) ?? "");
  const apri = (titolo: string) => {
    p.schermo.linguette.set(path, titolo);
    setAperta(titolo);
  };
  return [aperta, apri];
}

/** Comando che inserisce l'elenco delle stanze, per i luoghi che lo prevedono e non lo contengono. */
function useStanze({ p, nota, tipo, giro }: Props): (() => void) | null {
  const { path } = nota.file;
  // In attesa del dato non mostra proposte.
  const [elencate, setElencate] = useState(true);
  useEffect(() => void p.stanze.elencate(path).then(setElencate), [path, giro]);
  return tipo.stanze.includes(testo(nota.fm.genere)) && !elencate ? () => void p.stanze.elenca(path) : null;
}

/** Linguette con il numero di campi compilati e di note collegate. */
function Barra(props: Props & { aperta: string; apri: (titolo: string) => void }) {
  const { p, nota, tipo, dove, aperta, apri } = props,
    legami = p.indice.legami(nota);
  const quante = (l: Linguetta) => {
    const sezioni = tipo.sezioni.filter((x) => l.sezioni.includes(x.titolo));
    const campi = tipo.campi.filter(
      (c) =>
        scritto(c, nota.fm) &&
        (c.asse || c.pannello
          ? l.pezzi.includes(c.pannello || "assi")
          : sezioni.some((x) => x.campi.includes(c.chiave))),
    );
    const note = legami.filter((x) => sezioni.some((y) => y.relazioni.includes(chiaveLegame(x.relazione, x.inversa))));
    return campi.length + note.length;
  };
  return (
    <Linguette
      voci={[
        { chiave: "", nome: "Panoramica" },
        ...tipo.linguette.map((l) => ({ chiave: l.titolo, nome: l.titolo, quante: quante(l) })),
        ...(dove && !tipo.uno ? [{ chiave: LEGAMI, nome: LEGAMI, quante: legami.length }] : []),
      ]}
      aperta={aperta}
      apri={apri}
    />
  );
}

/** Annulla, Modifica e menu delle altre azioni. */
function Comandi({ p, nota, tipo, compila, cambia }: Props & { compila: boolean; cambia: () => void }) {
  const inGruppo = nota.fm.compagno === true;
  const voci: AltraAzione[] = [];
  if (daCompletare(p, nota, tipo).length)
    voci.push({
      icona: "sparkles",
      titolo: "Completa con suggerimenti",
      sotto: "Una proposta per ogni campo vuoto, coerente con il profilo",
      fai: () => new FinestraCompleta(p, nota, tipo).open(),
    });
  if (p.compagni.puo(nota) && p.indice.gruppo().length)
    voci.push({
      icona: "handshake",
      titolo: inGruppo ? "Lascia il gruppo" : "Viaggia con il gruppo",
      sotto: inGruppo ? "Resta nel luogo attuale" : "Segue gli spostamenti e partecipa alle scene",
      attiva: inGruppo,
      fai: () => void p.compagni.cambia(nota, !inGruppo),
    });
  return (
    <span class="gdr-comandi">
      <BottoneAnnulla p={p} path={nota.file.path} />
      <button class="gdr-lieve gdr-piccolo" onClick={cambia}>
        <Icona nome={compila ? "check" : "pencil"} /> {compila ? "Fatto" : "Modifica"}
      </button>
      <AltreAzioni voci={[...voci, ...perIGiocatori(p, nota)]} />
    </span>
  );
}

/** Strumenti della Panoramica: stanze, riquadri del tipo, appunti di gioco e orologio. */
function Strumenti(props: Props & { compila: boolean; elencaStanze: (() => void) | null }) {
  const { p, nota, tipo, compila } = props,
    { fm } = nota,
    orologio = tipo.orologio ? leggiOrologio(fm) : null,
    // Nei dungeon il comando per le stanze è in evidenza.
    elencaStanze = fm.genere === tipo.stanze[0] ? props.elencaStanze : null,
    conMappa = !!p.note.risolvi(fm.mappa, nota.file.path);
  return (
    <>
      {elencaStanze && (
        <button class="gdr-inizio" onClick={elencaStanze}>
          <Icona nome="door-open" /> Elenca le stanze
        </button>
      )}
      {elencaStanze && !conMappa && p.atlas.generatore && (
        <button class="gdr-inizio" onClick={() => p.atlas.genera(nota)}>
          <Icona nome="wand-sparkles" /> Genera la mappa in Atlas
        </button>
      )}
      <Riparo>
        <Pannelli p={p} nota={nota} tipo={tipo} nomi={tipo.pannelli} />
        {/* Per i personaggi giocanti gli appunti sono nello storico. */}
        {!tipo.pannelli.includes("percorso") || fm.genere !== "giocante" ? (
          <Ricordi p={p} nota={nota} titolo="Al tavolo" />
        ) : null}
      </Riparo>
      {orologio && (
        <Riparo>
          {compila ? (
            <SchedaOrologio p={p} nota={nota} o={orologio} />
          ) : (
            <LeggiOrologio p={p} nota={nota} o={orologio} />
          )}
        </Riparo>
      )}
    </>
  );
}

/** Strumenti di gioco: combattimento, statistiche e risorse. */
function InGioco({ p, nota, tipo, img }: Props & { img: TFile | null }) {
  return (
    <>
      <Tavolo p={p} nota={nota} img={img} />
      <Riparo>
        <Gioco p={p} path={nota.file.path} img={img} />
      </Riparo>
      {tipo.id === "personaggio" && (
        <Riparo>
          <Tracce p={p} nota={nota} />
        </Riparo>
      )}
    </>
  );
}

/** Parte finale della Panoramica: menzioni nelle voci, date da verificare e documento. */
function Chiusura({ p, nota, dove }: Props) {
  const dubbi = p.tempo.dubbi(nota);
  return (
    <>
      {dove && (
        <>
          <DaQuesteParti p={p} nota={nota} />
          <Nominate p={p} nota={nota} />
          <Citate p={p} nota={nota} />
        </>
      )}
      {dubbi.length > 0 && (
        <section class="gdr-meccanica">
          <h3>Date da verificare</h3>
          <DateDubbie p={p} dubbi={dubbi} di={nota} />
        </section>
      )}
      {p.documenti.e(nota) && (
        <Riparo>
          <Documento p={p} nota={nota} />
        </Riparo>
      )}
    </>
  );
}

/** Parte superiore di una voce, che precede il testo della nota. */
function Apertura({ cambia, src, ...resto }: Props & { cambia: () => void; src: string | null }) {
  const { p, nota } = resto;
  const comando = (
    <span class="gdr-comandi">
      <BottoneAnnulla p={p} path={nota.file.path} />
      {Platform.isMobile ? (
        <button class="gdr-x clickable-icon" aria-label="Modifica" onClick={cambia}>
          <Icona nome="pencil" />
        </button>
      ) : (
        <small class="gdr-stadio">{p.indice.stadio(nota)}</small>
      )}
    </span>
  );
  return (
    <Lettura
      p={p}
      nota={nota}
      tipo={resto.tipo}
      img={src}
      comando={comando}
      mappa={null}
      parte={null}
      barra={null}
      dove="sopra"
    >
      {null}
    </Lettura>
  );
}

/** Scheda in lettura o in modifica. Le nuove note si aprono in modifica e vi restano fino alla selezione di «Leggi». */
function Aperta(props: Props) {
  const { p, nota, tipo, dove } = props,
    { fm, file } = nota,
    { path } = file;
  const [compila, cambia] = useCompila(props),
    [aperta, apri] = useLinguetta(p, path),
    elencaStanze = useStanze(props);
  // Senza immagine la ricerca è omessa, perché un collegamento vuoto è risolto nella nota stessa.
  const figura = destinazione(fm.immagine) || destinazione(fm.image),
    img = figura ? p.app.metadataCache.getFirstLinkpathDest(figura, path) : null,
    src = img && p.app.vault.getResourcePath(img);
  const { colore } = tipo.scheda,
    tinta = colore && { "--gdr-tinta": `var(--color-${colore})` };
  if (dove === "sopra")
    return (
      <div class="gdr gdr-scheda gdr-pagina" style={tinta}>
        <Apertura {...props} cambia={cambia} src={src} />
      </div>
    );

  const parte = tipo.linguette.length ? (tipo.linguette.find((l) => l.titolo === aperta) ?? null) : undefined,
    suiLegami = !!dove && !tipo.uno && aperta === LEGAMI;
  /** Posizione di un elemento: linguetta che lo dichiara o Panoramica. */
  const qui = (pezzo: string) =>
    parte ? parte.pezzi.includes(pezzo) : !tipo.linguette.some((l) => l.pezzi.includes(pezzo));
  const scriviCampo = (c: Campo) => {
    if (dove && !inAlto(p, nota, tipo, c))
      apri(
        tipo.linguette.find((l) => tipo.sezioni.some((x) => l.sezioni.includes(x.titolo) && x.campi.includes(c.chiave)))
          ?.titolo ?? "",
      );
    p.schermo.chiede = { path, chiave: c.chiave };
    p.avvisa();
  };
  const che = cheCose(tipo.campi, fm),
    // In modifica i campi sono già visibili: restano le note e gli altri elementi.
    vuoti = compila
      ? []
      : tipo.campi.filter((c) => !aParte(c) && c.chiave !== "genere" && !scritto(c, fm) && riguarda(c, che)),
    // Le domande sono già mostrate separatamente.
    chieste = new Set(["in_breve", ...(dove ? daChiedere(tipo, fm).map((d) => d.campo) : [])]);
  const daAggiungere = (mostra: "pulsante" | "proposte") => (
    <AggiungiQui
      mostra={mostra}
      p={p}
      nota={nota}
      tipo={tipo}
      campi={vuoti}
      mancano={vuoti.filter((c) => diBase(c, che) && !chieste.has(c.chiave))}
      altro={azioniDella({ p, nota, tipo, img, elencaStanze })}
      scrivi={scriviCampo}
      // Le relazioni hanno una sezione dedicata e sono disponibili solo tramite ricerca.
      soloCampi={!dove && mostra === "proposte"}
    />
  );

  const comando = <Comandi {...props} compila={compila} cambia={cambia} />,
    barra = tipo.linguette.length > 0 && (
      <Barra {...props} aperta={suiLegami ? LEGAMI : (parte?.titolo ?? "")} apri={apri} />
    ),
    testa = dove && (
      <div class="gdr-testa">
        {daAggiungere("pulsante")}
        {comando}
      </div>
    );
  if (suiLegami)
    return (
      <div class="gdr gdr-scheda gdr-fondo" style={tinta}>
        {testa}
        {barra}
        <Legami p={p} path={path} dentro />
        <Citate p={p} nota={nota} />
      </div>
    );

  const strumenti = <Strumenti {...props} compila={compila} elencaStanze={elencaStanze} />,
    mappa = qui("mappa") && (
      <>
        <Riparo>
          <PiantaCitta p={p} nota={nota} />
        </Riparo>
        <Riparo>
          <Mappa p={p} path={path} />
        </Riparo>
      </>
    );
  // Segnala l'area di testo finché è vuota.
  const senzaTesto = (p.app.metadataCache.getFileCache(file)?.sections ?? []).every((s) =>
    ["yaml", "code"].includes(s.type),
  );
  return (
    <div class={`gdr gdr-scheda ${dove ? "gdr-fondo" : ""}`} style={tinta}>
      {testa}
      {compila ? (
        <>
          {!dove && (
            <div class="gdr-testa">
              <span class="gdr-tipo-nota">
                <Icona nome={tipo.icona} /> {tipo.nome}
              </span>
              {comando}
            </div>
          )}
          {barra}
          <div class={src && !parte ? "gdr-con-immagine" : ""}>
            {src && !parte && <img src={src} alt={nota.nome} />}
            <div>
              <Campi p={p} nota={nota} tipo={tipo} parte={parte} />
            </div>
          </div>
          {!parte && strumenti}
          {mappa}
        </>
      ) : (
        <Lettura
          p={p}
          nota={nota}
          tipo={tipo}
          img={src}
          comando={comando}
          mappa={mappa}
          parte={parte}
          barra={barra}
          dove={dove}
        >
          {strumenti}
          {parte ? null : daAggiungere("proposte")}
        </Lettura>
      )}
      {parte && (
        <Riparo>
          <Pannelli p={p} nota={nota} tipo={tipo} nomi={parte.pezzi} />
        </Riparo>
      )}
      {qui("gioco") && <InGioco {...props} img={img} />}
      {!parte && <Chiusura {...props} />}
      {!dove && daAggiungere("pulsante")}
      <Mostrata p={p} nota={nota} />
      {!parte && <Svela p={p} path={path} />}
      {senzaTesto && !parte && !dove && (
        <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => p.note.cursoreNelTesto()}>
          <Icona nome="pen-line" /> Il testo della nota si scrive qui sotto: descrizione, storia, appunti
        </button>
      )}
    </div>
  );
}
