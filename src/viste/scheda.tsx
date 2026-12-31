/** @file Composizione della scheda di una nota. */
import { Platform } from "obsidian";
import { FinestraDiceria } from "../finestre/diceria";
import { useEffect, useState } from "preact/hooks";
import { proprietaRotte } from "../cuore/blocchi";
import type Nucleo from "../main";
import { aParte, cheCose, chiaveLegame, destinazione, diBase, riguarda, type Campo, type Tipo } from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import { daCompletare, FinestraCompleta } from "../finestre/genera";
import type { Nota } from "../servizi/indice";
import { Campi } from "./campi";
import { AltreAzioni, BottoneAnnulla, DateDubbie, Icona, useMondo } from "./comuni";
import { Tracce } from "./aggiunte";
import { FinestraCompila } from "../finestre/compila";
import { FinestraStemma } from "../finestre/stemma";
import { PiantaCitta } from "./citta";
import { Gioco } from "./gioco";
import { Citate, Legami, Nominate } from "./legami";
import { Linguette } from "./linguette";
import { AggiungiQui, DaQuesteParti, daChiedere } from "./voce";
import { Ricordi } from "./ricordi";
import { Pannelli } from "./meccaniche";
import { Mappa } from "./mappa";
import { inAlto, Lettura, scritto } from "./lettura";
import { LeggiOrologio, SchedaOrologio } from "./orologio";
import { Riparo } from "./riparo";
import { Documento } from "./documento";
import { FinestraCarattere, FinestraCreazione } from "../finestre/creazione";
import { FinestraEsagoni } from "../finestre/esagoni";
import { SOPRANNOMI, soprannomi } from "./soprannomi";
import { Mostrata, perIGiocatori } from "./platea";
import { Tavolo } from "./tavolo";
import { Svela } from "./svela";

const piano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
/** Tipo mancante o non riconosciuto, con le azioni per correggerlo. */
function SenzaTipo({ p, path }: { p: Nucleo; path: string }) {
  const file = p.note.file(path),
    giro = useMondo(p),
    [rotta, setRotta] = useState(0);
  useEffect(() => {
    if (file) void p.app.vault.cachedRead(file).then((t) => setRotta(proprietaRotte(t)));
  }, [path, giro]);
  if (!file) return null;
  if (rotta)
    return (
      <div class="gdr">
        <p class="gdr-errore">
          Errore di sintassi nelle proprietà della nota, vicino alla riga {rotta}: i valori che contengono i due punti
          vanno racchiusi tra virgolette. Fino alla correzione la scheda non è disponibile e la nota non viene
          modificata.
        </p>
      </div>
    );
  const scritto = testo(p.app.metadataCache.getFileCache(file)?.frontmatter?.tipo),
    simile = scritto && p.config.modello.tipi.find((t) => [t.id, t.nome].some((x) => piano(x) === piano(scritto)));
  return (
    <div class="gdr gdr-riga">
      <span class="gdr-piano">
        {simile
          ? `Il tipo di questa nota è scritto «${scritto}».`
          : scritto
            ? `Il tipo «${scritto}» non esiste o appartiene a un pacchetto disattivato nelle impostazioni.`
            : "Questa nota non ha ancora un tipo."}
      </span>
      {simile ? (
        <button onClick={() => void p.note.cambiaFm(file, (fm) => void (fm.tipo = simile.id))}>
          Correggi in «{simile.id}»
        </button>
      ) : (
        <button onClick={() => p.finestraCrea(file.basename, file)}>Scegli il tipo</button>
      )}
    </div>
  );
}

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
/** Scheda in lettura o in modifica. Le nuove note si aprono in modifica e vi restano fino alla selezione di «Leggi». */
function Aperta(props: { p: Nucleo; nota: Nota; tipo: Tipo; giro: number; dove?: "sopra" | "sotto" }) {
  const { p, nota, tipo, giro, dove } = props;
  const { fm, file } = nota,
    path = file.path;
  const nuova = () => !tipo.campi.some((c) => c.chiave !== "genere" && !(c.chiave in tipo.nasce) && scritto(c, fm));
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
  // In attesa del dato non mostra proposte.
  const [elencate, setElencate] = useState(true);
  useEffect(() => void p.stanze.elencate(path).then(setElencate), [path, giro]);
  // Senza immagine la ricerca è omessa, perché un collegamento vuoto è risolto nella nota stessa.
  const figura = destinazione(fm.immagine) || destinazione(fm.image),
    img = figura ? p.app.metadataCache.getFirstLinkpathDest(figura, path) : null,
    src = img && p.app.vault.getResourcePath(img);
  // Segnala l'area di testo finché è vuota.
  const senzaTesto = (p.app.metadataCache.getFileCache(file)?.sections ?? []).every((s) =>
    ["yaml", "code"].includes(s.type),
  );
  const orologio = tipo.orologio ? leggiOrologio(fm) : null;
  // Nei dungeon il comando per le stanze è in evidenza.
  const senzaStanze = tipo.stanze.includes(testo(fm.genere)) && !elencate ? () => void p.stanze.elenca(path) : null;
  const inVista = fm.genere === tipo.stanze[0],
    daGenerare = !p.note.risolvi(fm.mappa, path) && p.atlas.generatore;
  const altro = [
    ...(tipo.uno
      ? [
          {
            icona: "map",
            titolo: p.azgaar.registro ? "Aggiorna la mappa di Azgaar" : "Mappa di Azgaar",
            sotto: p.azgaar.diversa
              ? "Mappa modificata: aggiorna le note"
              : p.azgaar.registro
                ? "Aggiorna le note o riporta le modifiche nella mappa"
                : "Regni, città, culture e fedi diventano note",
            fai: () => p.finestraAzgaar(),
          },
        ]
      : []),
    ...(senzaStanze && !inVista
      ? [{ icona: "door-open", titolo: "Stanze", sotto: "Elenco nella nota", fai: senzaStanze }]
      : []),
    ...(senzaStanze && !inVista && daGenerare
      ? [
          {
            icona: "wand-sparkles",
            titolo: "Mappa da Atlas",
            sotto: "Una pianta disegnata da Atlas, con le sue stanze",
            fai: () => p.atlas.genera(nota),
          },
        ]
      : []),
    ...(nota.tipo === "missione"
      ? [
          {
            icona: "message-square-quote",
            titolo: "Diceria",
            sotto: "Come si viene a sapere della missione, e da chi",
            spicca: ["hidden", "open", ""].includes(testo(fm.status)),
            fai: () => new FinestraDiceria(p, nota).open(),
          },
        ]
      : []),
    {
      icona: "table",
      titolo: "Elenco filtrato",
      sotto: "Una tabella delle note che rispondono a certe condizioni, sempre aggiornata",
      fai: () => void p.elenchi.inserisci(nota.file, p.elenchi.legateA(nota)),
    },
    ...(p.esagoni.puo(nota) && !p.esagoni.ha(nota)
      ? [
          {
            icona: "hexagon",
            titolo: "Mappa a esagoni",
            sotto: "Esplorazione a caselle, con terreno e contenuti",
            spicca: true,
            fai: () => new FinestraEsagoni(p, nota).open(),
          },
        ]
      : []),
    ...(nota.tipo === "personaggio" && fm.genere === "giocante"
      ? [
          {
            icona: "wand-sparkles",
            titolo: "Creazione guidata",
            sotto: "Classe, caratteristiche e carattere, con procedura guidata",
            spicca: !!p.config.modulo && !testo(p.qui.numeri(nota).classe),
            fai: () => new FinestraCreazione(p, nota).open(),
          },
        ]
      : []),
    ...(nota.tipo === "personaggio" && fm.genere !== "giocante"
      ? [
          {
            icona: "dices",
            titolo: "Carattere a caso",
            sotto: "Paure, credenze, difetti, modi di fare",
            fai: () => new FinestraCarattere(p, nota).open(),
          },
        ]
      : []),
    ...(tipo.orologio && !orologio
      ? [
          {
            icona: "clock",
            titolo: "Orologio",
            sotto: "Conto alla rovescia con un effetto a ogni passo",
            fai: () => void p.tempo.passi(nota, 6),
          },
        ]
      : []),
    ...(tipo.scheda.immagine === "stemma" && (!img || fm.stemma)
      ? [
          {
            icona: "shield",
            titolo: "Stemma",
            sotto: fm.stemma ? "Cambia colori e figura" : "Generato dai dati della nota",
            fai: () => new FinestraStemma(p, nota).open(),
          },
        ]
      : []),
    ...(tipo.voce && !soprannomi(nota).length
      ? [
          {
            icona: "at-sign",
            titolo: "Soprannomi",
            sotto: "Altri nomi, riconosciuti nella ricerca e nei testi",
            fai: () => {
              p.schermo.chiede = { path, chiave: SOPRANNOMI };
              p.avvisa();
            },
          },
        ]
      : []),
    ...(img
      ? []
      : [
          {
            icona: "image",
            titolo: "Immagine",
            sotto: "Dal vault o dal computer",
            fai: () => p.note.scegliImmagine(file),
          },
        ]),
    ...(fm.mappa
      ? []
      : [
          {
            icona: "map",
            titolo: "Mappa",
            sotto: "Immagine, scena di Atlas o disegno",
            fai: () => p.note.scegliMappa(file),
          },
        ]),
  ];
  // Linguette; la stringa vuota indica la Panoramica. La selezione è conservata fino alla chiusura di Obsidian.
  const [aperta, setAperta] = useState(p.schermo.linguette.get(path) ?? "");
  const conLinguette = tipo.linguette.length > 0;
  const parte = conLinguette ? (tipo.linguette.find((l) => l.titolo === aperta) ?? null) : undefined;
  /** Posizione di un elemento: linguetta che lo dichiara o Panoramica. */
  const qui = (pezzo: string) =>
    parte ? parte.pezzi.includes(pezzo) : !tipo.linguette.some((l) => l.pezzi.includes(pezzo));
  const legami = p.indice.legami(nota),
    dubbi = dove === "sopra" ? [] : p.tempo.dubbi(nota);
  const suiLegami = !!dove && !tipo.uno && aperta === LEGAMI;
  const barra = conLinguette && (
    <Linguette
      voci={[
        { chiave: "", nome: "Panoramica" },
        ...tipo.linguette.map((l) => {
          const sue = tipo.sezioni.filter((x) => l.sezioni.includes(x.titolo));
          const campi = tipo.campi.filter(
            (c) =>
              scritto(c, fm) &&
              (c.asse || c.pannello
                ? l.pezzi.includes(c.pannello || "assi")
                : sue.some((x) => x.campi.includes(c.chiave))),
          );
          const note = legami.filter((x) =>
            sue.some((y) => y.relazioni.includes(chiaveLegame(x.relazione, x.inversa))),
          );
          return { chiave: l.titolo, nome: l.titolo, quante: campi.length + note.length };
        }),
        ...(dove && !tipo.uno ? [{ chiave: LEGAMI, nome: LEGAMI, quante: legami.length }] : []),
      ]}
      aperta={suiLegami ? LEGAMI : (parte?.titolo ?? "")}
      apri={(k) => {
        p.schermo.linguette.set(path, k);
        setAperta(k);
      }}
    />
  );
  const parti = (
    <>
      {senzaStanze && inVista && (
        <button class="gdr-inizio" onClick={senzaStanze}>
          <Icona nome="door-open" /> Elenca le stanze
        </button>
      )}
      {senzaStanze && inVista && daGenerare && (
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
  const mappa = qui("mappa") && (
    <>
      <Riparo>
        <PiantaCitta p={p} nota={nota} />
      </Riparo>
      <Riparo>
        <Mappa p={p} path={path} />
      </Riparo>
    </>
  );
  const { colore } = tipo.scheda;
  const comando = (
    <span class="gdr-comandi">
      <BottoneAnnulla p={p} path={path} />
      <button class="gdr-lieve gdr-piccolo" onClick={cambia}>
        <Icona nome={compila ? "check" : "pencil"} /> {compila ? "Fatto" : "Modifica"}
      </button>
      <AltreAzioni
        voci={[
          ...(daCompletare(p, nota, tipo).length
            ? [
                {
                  icona: "sparkles",
                  titolo: "Completa con suggerimenti",
                  sotto: "Una proposta per ogni campo vuoto, coerente con il profilo",
                  fai: () => new FinestraCompleta(p, nota, tipo).open(),
                },
              ]
            : []),
          ...(p.compagni.puo(nota) && p.indice.gruppo().length
            ? [
                {
                  icona: "handshake",
                  titolo: fm.compagno === true ? "Lascia il gruppo" : "Viaggia con il gruppo",
                  sotto:
                    fm.compagno === true ? "Resta nel luogo attuale" : "Segue gli spostamenti e partecipa alle scene",
                  attiva: fm.compagno === true,
                  fai: () => void p.compagni.cambia(nota, fm.compagno !== true),
                },
              ]
            : []),
          ...perIGiocatori(p, nota),
        ]}
      />
    </span>
  );
  const che = cheCose(tipo.campi, fm),
    vuoti = tipo.campi.filter((c) => !aParte(c) && c.chiave !== "genere" && !scritto(c, fm) && riguarda(c, che)),
    // Le domande sono già mostrate separatamente.
    chieste = new Set(["in_breve", ...(dove ? daChiedere(tipo, fm).map((d) => d.campo) : [])]);
  const scriviCampo = (c: Campo) => {
    if (dove && !inAlto(p, nota, tipo, c)) {
      const sua = tipo.linguette.find((l) =>
        tipo.sezioni.some((x) => l.sezioni.includes(x.titolo) && x.campi.includes(c.chiave)),
      );
      p.schermo.linguette.set(path, sua?.titolo ?? "");
      setAperta(sua?.titolo ?? "");
    }
    p.schermo.chiede = { path, chiave: c.chiave };
    p.avvisa();
  };
  /** In modifica i campi sono già visibili: restano le note e gli altri elementi. */
  const daAggiungere = (mostra: "pulsante" | "proposte") => (
    <AggiungiQui
      mostra={mostra}
      p={p}
      nota={nota}
      tipo={tipo}
      campi={compila ? [] : vuoti}
      mancano={compila ? [] : vuoti.filter((c) => diBase(c, che) && !chieste.has(c.chiave))}
      altro={altro}
      scrivi={scriviCampo}
      // Le relazioni hanno una sezione dedicata e sono disponibili solo tramite ricerca.
      soloCampi={!dove && mostra === "proposte"}
    />
  );
  const aggiungi = daAggiungere("pulsante");
  const tinta = colore && { "--gdr-tinta": `var(--color-${colore})` };
  const lettura = (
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
      {parti}
      {parte ? null : daAggiungere("proposte")}
    </Lettura>
  );
  if (dove === "sopra")
    return (
      <div class="gdr gdr-scheda gdr-pagina" style={tinta}>
        <Lettura
          p={p}
          nota={nota}
          tipo={tipo}
          img={src}
          comando={
            <span class="gdr-comandi">
              <BottoneAnnulla p={p} path={path} />
              {Platform.isMobile ? (
                <button class="gdr-x clickable-icon" aria-label="Modifica" onClick={cambia}>
                  <Icona nome="pencil" />
                </button>
              ) : (
                <small class="gdr-stadio">{p.indice.stadio(nota)}</small>
              )}
            </span>
          }
          mappa={null}
          parte={null}
          barra={null}
          dove="sopra"
        >
          {null}
        </Lettura>
      </div>
    );
  if (suiLegami)
    return (
      <div class="gdr gdr-scheda gdr-fondo" style={tinta}>
        <div class="gdr-testa">
          {aggiungi}
          {comando}
        </div>
        {barra}
        <Legami p={p} path={path} dentro />
        <Citate p={p} nota={nota} />
      </div>
    );
  return (
    <div
      class={`gdr gdr-scheda ${dove ? "gdr-fondo" : ""}`}
      style={colore && { "--gdr-tinta": `var(--color-${colore})` }}
    >
      {dove && (
        <div class="gdr-testa">
          {aggiungi}
          {comando}
        </div>
      )}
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
          {!parte && parti}
          {mappa}
        </>
      ) : (
        lettura
      )}
      {parte && (
        <Riparo>
          <Pannelli p={p} nota={nota} tipo={tipo} nomi={parte.pezzi} />
        </Riparo>
      )}
      {qui("gioco") && (
        <>
          <Tavolo p={p} nota={nota} img={img} />
          <Riparo>
            <Gioco p={p} path={path} img={img} />
          </Riparo>
          {tipo.id === "personaggio" && (
            <Riparo>
              <Tracce p={p} nota={nota} />
            </Riparo>
          )}
        </>
      )}
      {dove && !parte && (
        <>
          <DaQuesteParti p={p} nota={nota} />
          <Nominate p={p} nota={nota} />
          <Citate p={p} nota={nota} />
        </>
      )}
      {!parte && dubbi.length > 0 && (
        <section class="gdr-meccanica">
          <h3>Date da verificare</h3>
          <DateDubbie p={p} dubbi={dubbi} di={nota} />
        </section>
      )}
      {!parte && p.documenti.e(nota) && (
        <Riparo>
          <Documento p={p} nota={nota} />
        </Riparo>
      )}
      {!dove && aggiungi}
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
