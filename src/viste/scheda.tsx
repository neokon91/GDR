import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { chiaveLegame, destinazione } from "../cuore/modello";
import type { Tipo } from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import type { Nota } from "../servizi/indice";
import { Campi } from "./campi";
import { BottoneAnnulla, Icona, useMondo } from "./comuni";
import { Gioco } from "./gioco";
import { Linguette } from "./linguette";
import { Pannelli } from "./meccaniche";
import { Mappa } from "./mappa";
import { Lettura, scritto } from "./lettura";
import { LeggiOrologio, SchedaOrologio } from "./orologio";
import { Riparo } from "./riparo";
import { Tavolo } from "./tavolo";
import { Svela } from "./svela";

const piano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
/** Il tipo manca, o è scritto in un modo che non si riconosce: si dice quale dei due, e si rimedia da qui. */
function SenzaTipo({ p, path }: { p: Nucleo; path: string }) {
  const file = p.note.file(path);
  if (!file) return null;
  const scritto = testo(p.app.metadataCache.getFileCache(file)?.frontmatter?.tipo),
    simile = scritto && p.config.modello.tipi.find((t) => [t.id, t.nome].some((x) => piano(x) === piano(scritto)));
  return (
    <div class="gdr gdr-riga">
      <span class="gdr-piano">
        {simile
          ? `Il tipo di questa nota è scritto «${scritto}».`
          : scritto
            ? `Il tipo «${scritto}» non esiste, o è in un pacchetto spento nelle impostazioni.`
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

export function Scheda({ p, path }: { p: Nucleo; path: string }) {
  const giro = useMondo(p);
  const nota = p.indice.nota(path),
    tipo = nota && p.config.tipo(nota.tipo);
  if (!nota || !tipo) return <SenzaTipo p={p} path={path} />;
  return <Aperta key={tipo.id} p={p} nota={nota} tipo={tipo} giro={giro} />;
}

/**
 * La scheda si legge; «Compila» mostra tutti i campi del suo genere in fila, per chi sta costruendo. Una nota appena
 * nata si apre già così, e ci resta finché non si dice «Leggi»: non cambia forma sotto le dita.
 */
function Aperta({ p, nota, tipo, giro }: { p: Nucleo; nota: Nota; tipo: Tipo; giro: number }) {
  const { fm, file } = nota,
    path = file.path;
  const nuova = () => !tipo.campi.some((c) => c.chiave !== "genere" && !(c.chiave in tipo.nasce) && scritto(c, fm));
  const [compila, setCompila] = useState(() => p.schermo.compila.has(path) || nuova());
  const cambia = () => {
    if (compila) p.schermo.compila.delete(path);
    else p.schermo.compila.add(path);
    setCompila(!compila);
  };
  // Finché non si sa, non si propone.
  const [elencate, setElencate] = useState(true);
  useEffect(() => void p.stanze.elencate(path).then(setElencate), [path, giro]);
  // Un link vuoto per Obsidian è la nota stessa: senza immagine non si cerca niente.
  const dove = destinazione(fm.immagine) || destinazione(fm.image),
    img = dove ? p.app.metadataCache.getFirstLinkpathDest(dove, path) : null,
    src = img && p.app.vault.getResourcePath(img);
  // Lo spazio per scrivere, da vuoto, è solo un buco: lo si indica finché non c'è niente.
  const senzaTesto = (p.app.metadataCache.getFileCache(file)?.sections ?? []).every((s) =>
    ["yaml", "code"].includes(s.type),
  );
  const orologio = tipo.orologio ? leggiOrologio(fm) : null;
  // In un dungeon le stanze sono il punto: il bottone sta in vista. Altrove è una possibilità fra le altre.
  const senzaStanze = tipo.stanze.includes(testo(fm.genere)) && !elencate ? () => void p.stanze.elenca(path) : null;
  const inVista = fm.genere === tipo.stanze[0];
  const altro = [
    ...(senzaStanze && !inVista
      ? [{ icona: "door-open", titolo: "Stanze", sotto: "Elenco nella nota", fai: senzaStanze }]
      : []),
    ...(tipo.orologio && !orologio
      ? [
          {
            icona: "clock",
            titolo: "Orologio",
            sotto: "Conto alla rovescia: a ogni passo succede qualcosa",
            fai: () => void p.tempo.passi(nota, 6),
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
  // Le linguette: «» è la Panoramica. Quella aperta resta aperta finché Obsidian è acceso.
  const [aperta, setAperta] = useState(p.schermo.linguette.get(path) ?? "");
  const conLinguette = tipo.linguette.length > 0;
  const parte = conLinguette ? (tipo.linguette.find((l) => l.titolo === aperta) ?? null) : undefined;
  /** Dove sta un pezzo: nella linguetta che lo nomina, altrimenti in Panoramica. */
  const qui = (pezzo: string) =>
    parte ? parte.pezzi.includes(pezzo) : !tipo.linguette.some((l) => l.pezzi.includes(pezzo));
  const legami = p.indice.legami(nota);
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
      ]}
      aperta={parte?.titolo ?? ""}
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
      <Riparo>
        <Pannelli p={p} nota={nota} tipo={tipo} nomi={tipo.pannelli} />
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
    <Riparo>
      <Mappa p={p} path={path} />
    </Riparo>
  );
  const { colore } = tipo.scheda;
  const comando = (
    <span class="gdr-comandi">
      <BottoneAnnulla p={p} path={path} />
      <button class="gdr-lieve gdr-piccolo" onClick={cambia}>
        <Icona nome={compila ? "eye" : "list-checks"} /> {compila ? "Leggi" : "Compila"}
      </button>
    </span>
  );
  return (
    <div class="gdr gdr-scheda" style={colore && { "--gdr-tinta": `var(--color-${colore})` }}>
      {compila ? (
        <>
          <div class="gdr-testa">
            <span class="gdr-tipo-nota">
              <Icona nome={tipo.icona} /> {tipo.nome}
            </span>
            {comando}
          </div>
          {barra}
          <div class={src && !parte ? "gdr-con-immagine" : ""}>
            {src && !parte && <img src={src} alt={nota.nome} />}
            <div>
              <Campi p={p} nota={nota} tipo={tipo} altro={altro} parte={parte} />
            </div>
          </div>
          {!parte && parti}
          {mappa}
        </>
      ) : (
        <Lettura
          p={p}
          nota={nota}
          tipo={tipo}
          img={src}
          altro={altro}
          comando={comando}
          mappa={mappa}
          parte={parte}
          barra={barra}
        >
          {parti}
        </Lettura>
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
        </>
      )}
      {!parte && <Svela p={p} path={path} />}
      {senzaTesto && !parte && (
        <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => p.note.cursoreNelTesto()}>
          <Icona nome="pen-line" /> Scrivi qui sotto il testo della nota: descrizione, storia, appunti
        </button>
      )}
    </div>
  );
}
