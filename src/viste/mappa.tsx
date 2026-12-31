/** @file Mappa associata a una nota. */
import type { TFile } from "obsidian";
import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { leggiCitta } from "../cuore/citta";
import { destinazione, eImmagine } from "../cuore/modello";
import { leggiSegnaposti, type Segnaposto } from "../cuore/segnaposti";
import { Icona, Md } from "./comuni";

/** Plugin richiesto da ogni formato e messaggio in sua assenza. */
function comeMappa(p: Nucleo, f: TFile): { md: string } | { manca: string } | { scena: TFile } {
  const acceso = (id: string) => p.acceso(id);
  if (f.extension === "atlasmap") return acceso("atlas-vtt") ? { md: `![[${f.path}]]` } : { scena: f };
  if (/\.excalidraw(\.md)?$/.test(f.path))
    return acceso("obsidian-excalidraw-plugin") ? { md: `![[${f.path}]]` } : { manca: "Excalidraw" };
  if (acceso("zoom-map") && f.extension !== "canvas")
    return { md: "```zoommap\nimage: " + f.path + "\nheight: 420px\nminZoom: 0.05\nmaxZoom: 8\n```" };
  return { md: `![[${f.path}]]` };
}

type Ferma = { sfondo: TFile; segnaposti: Segnaposto[] };
/** Immagine di una scena, in assenza di Atlas. `undefined` durante la lettura, `null` in caso di errore. */
function useScena(p: Nucleo, f: TFile | null): Ferma | null | undefined {
  const [letta, setLetta] = useState<Ferma | null>();
  useEffect(() => {
    if (!f) return;
    let vivo = true;
    void p.app.vault.cachedRead(f).then((json) => {
      const s = leggiSegnaposti(json),
        sfondo = s && p.note.file(s.sfondo);
      if (vivo) setLetta(sfondo && eImmagine(sfondo.path) ? { sfondo, segnaposti: s.segnaposti } : null);
    });
    return () => void (vivo = false);
  }, [f?.path, f?.stat.mtime]);
  return letta;
}

/** Anteprima della mappa di Atlas con i segnaposti, collegati ai rispettivi luoghi. */
function MappaFerma({ p, sfondo, segnaposti }: Ferma & { p: Nucleo }) {
  const [misura, setMisura] = useState<{ l: number; a: number } | null>(null);
  return (
    <div class="gdr-pianta">
      <img
        src={p.app.vault.getResourcePath(sfondo)}
        alt="La mappa"
        onLoad={(e) => setMisura({ l: e.currentTarget.naturalWidth, a: e.currentTarget.naturalHeight })}
      />
      {misura &&
        segnaposti.map((s) => {
          const nota = p.indice.nota(s.path),
            style = { left: `${(s.x / misura.l) * 100}%`, top: `${(s.y / misura.a) * 100}%` };
          if (s.numero)
            return (
              <b key={s.id} class="gdr-numero gdr-segno" style={style}>
                {s.numero}
              </b>
            );
          return (
            nota && (
              <button
                key={s.id}
                class="gdr-lieve gdr-segnaposto"
                style={style}
                onClick={() => void p.note.apri(nota.file)}
              >
                <Icona nome="map-pin" />
                <small>{nota.nome}</small>
              </button>
            )
          );
        })}
    </div>
  );
}

export function Mappa({ p, path }: { p: Nucleo; path: string }) {
  const nota = p.indice.nota(path),
    dove = destinazione(nota?.fm.mappa),
    f = dove ? p.app.metadataCache.getFirstLinkpathDest(dove, path) : null,
    come = f && comeMappa(p, f),
    ferma = useScena(p, come && "scena" in come ? come.scena : null);
  // Per le città è mostrata la pianta interattiva; la scena si apre in Atlas.
  if (!nota || !dove || (f?.extension === "atlasmap" && leggiCitta(nota.fm))) return null;
  // In assenza di Atlas apre l'immagine della scena.
  const daAprire = come && "scena" in come ? ferma?.sfondo : f;
  return (
    <div class="gdr-mappa">
      <div class="gdr-testa">
        <b>Mappa</b>
        <div class="gdr-riga">
          {daAprire && (
            <button class="gdr-lieve" onClick={() => void p.note.apri(daAprire, true)}>
              <Icona nome="maximize-2" /> Apri
            </button>
          )}
          <button
            class="gdr-x clickable-icon"
            aria-label="Rimuovi la mappa"
            onClick={() =>
              void p.note.cambiaFm(nota.file, (fm) => {
                delete fm.mappa;
              })
            }
          >
            <Icona nome="x" />
          </button>
        </div>
      </div>
      {!come ? (
        <p class="gdr-piano">Non trovo «{dove}» nel vault.</p>
      ) : "manca" in come ? (
        <p class="gdr-piano">Questa mappa si vede con il plugin {come.manca}.</p>
      ) : "scena" in come ? (
        <>
          {ferma && <MappaFerma key={ferma.sfondo.path} p={p} {...ferma} />}
          {ferma !== undefined && (
            <p class="gdr-piano">
              {ferma ? "Pedine, nebbia e luci sono disponibili" : "Questa mappa si vede"} su un computer, con Atlas VTT.
            </p>
          )}
        </>
      ) : (
        <Md p={p} testo={come.md} path={path} />
      )}
    </div>
  );
}
