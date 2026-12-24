import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { destinazione } from "../cuore/modello";
import type { Tipo } from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import type { Nota } from "../servizi/indice";
import { Campi } from "./campi";
import { Icona, useMondo } from "./comuni";
import { Gioco } from "./gioco";
import { Mappa } from "./mappa";
import { Lettura, scritto } from "./lettura";
import { LeggiOrologio, SchedaOrologio } from "./orologio";
import { Riparo } from "./riparo";
import { Tavolo } from "./tavolo";
import { Svela } from "./svela";

export function Scheda({ p, path }: { p: Nucleo; path: string }) {
  const giro = useMondo(p);
  const nota = p.indice.nota(path),
    tipo = nota && p.config.tipo(nota.tipo);
  if (!nota || !tipo)
    return (
      <p class="gdr-piano">
        Questa nota non ha ancora un tipo: scrivi <code>tipo: luogo</code> nelle proprietà.
      </p>
    );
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
  const parti = (
    <>
      {senzaStanze && inVista && (
        <button class="gdr-inizio" onClick={senzaStanze}>
          <Icona nome="door-open" /> Elenca le stanze
        </button>
      )}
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
  const mappa = (
    <Riparo>
      <Mappa p={p} path={path} />
    </Riparo>
  );
  const { colore } = tipo.scheda;
  const comando = (
    <button class="gdr-lieve gdr-piccolo" onClick={cambia}>
      <Icona nome={compila ? "eye" : "list-checks"} /> {compila ? "Leggi" : "Compila"}
    </button>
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
          <div class={src ? "gdr-con-immagine" : ""}>
            {src && <img src={src} alt={nota.nome} />}
            <div>
              <Campi p={p} nota={nota} tipo={tipo} altro={altro} />
            </div>
          </div>
          {parti}
          {mappa}
        </>
      ) : (
        <Lettura p={p} nota={nota} tipo={tipo} img={src} altro={altro} comando={comando} mappa={mappa}>
          {parti}
        </Lettura>
      )}
      <Tavolo p={p} nota={nota} img={img} />
      <Riparo>
        <Gioco p={p} path={path} img={img} />
      </Riparo>
      <Svela p={p} path={path} />
      {senzaTesto && (
        <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => p.note.cursoreNelTesto()}>
          <Icona nome="pen-line" /> Scrivi qui sotto il testo della nota: descrizione, storia, appunti
        </button>
      )}
    </div>
  );
}
