import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { destinazione } from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import { Campi } from "./campi";
import { Icona, useMondo } from "./comuni";
import { Gioco } from "./gioco";
import { Mappa } from "./mappa";
import { SchedaOrologio } from "./orologio";
import { Riparo } from "./riparo";
import { Tavolo } from "./tavolo";
import { Svela } from "./svela";

/** La scheda di una nota: solo i campi che servono, gli altri dietro «Aggiungi»; sotto, la parte del gioco. */
export function Scheda({ p, path }: { p: Nucleo; path: string }) {
  const giro = useMondo(p);
  // Finché non si sa, non si propone.
  const [elencate, setElencate] = useState(true);
  useEffect(() => void p.stanze.elencate(path).then(setElencate), [path, giro]);
  const nota = p.indice.nota(path),
    tipo = nota && p.config.tipo(nota.tipo);
  if (!nota || !tipo)
    return (
      <p class="gdr-piano">
        Questa nota non ha ancora un tipo: scrivi <code>tipo: luogo</code> nelle proprietà.
      </p>
    );
  // Un link vuoto per Obsidian è la nota stessa: senza immagine non si cerca niente.
  const dove = destinazione(nota.fm.immagine) || destinazione(nota.fm.image),
    img = dove ? p.app.metadataCache.getFirstLinkpathDest(dove, path) : null;
  const orologio = tipo.orologio ? leggiOrologio(nota.fm) : null;
  // In un dungeon le stanze sono il punto: il bottone sta in vista. Altrove è una possibilità fra le altre.
  const senzaStanze =
    tipo.stanze.includes(testo(nota.fm.genere)) && !elencate ? () => void p.stanze.elenca(path) : null;
  const inVista = nota.fm.genere === tipo.stanze[0];
  const altro = [
    ...(senzaStanze && !inVista ? [{ titolo: "Stanze", icona: "door-open", fai: senzaStanze }] : []),
    ...(tipo.orologio && !orologio
      ? [{ titolo: "Orologio", icona: "clock", fai: () => void p.tempo.passi(nota, 6) }]
      : []),
    ...(img ? [] : [{ titolo: "Immagine", icona: "image", fai: () => p.note.scegliImmagine(nota.file) }]),
    ...(nota.fm.mappa ? [] : [{ titolo: "Mappa", icona: "map", fai: () => p.note.scegliMappa(nota.file) }]),
  ];
  return (
    <div class="gdr gdr-scheda">
      <div class="gdr-testa">
        <span class="gdr-piano">
          <Icona nome={tipo.icona} /> {tipo.nome}
        </span>
        {tipo.domanda && <em>{tipo.domanda}</em>}
      </div>
      <div class={img ? "gdr-con-immagine" : ""}>
        {img && <img src={p.app.vault.getResourcePath(img)} alt={nota.nome} />}
        <div>
          <Campi p={p} nota={nota} tipo={tipo} altro={altro} />
        </div>
      </div>
      {senzaStanze && inVista && (
        <button class="gdr-inizio" onClick={senzaStanze}>
          <Icona nome="door-open" /> Elenca le stanze
        </button>
      )}
      {orologio && (
        <Riparo>
          <SchedaOrologio p={p} nota={nota} o={orologio} />
        </Riparo>
      )}
      <Riparo>
        <Mappa p={p} path={path} />
      </Riparo>
      <Tavolo p={p} nota={nota} img={img} />
      <Riparo>
        <Gioco p={p} path={path} />
      </Riparo>
      <Svela p={p} path={path} />
    </div>
  );
}
