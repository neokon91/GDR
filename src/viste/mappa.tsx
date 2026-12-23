import type { TFile } from "obsidian";
import type Nucleo from "../main";
import { destinazione } from "../cuore/modello";
import { Icona, Md } from "./comuni";

/** Che cosa mostra una mappa: con quale plugin, e che cosa dire se non c'è. */
function comeMappa(p: Nucleo, f: TFile): { md: string } | { manca: string } {
  const acceso = (id: string) => p.acceso(id);
  if (f.extension === "atlasmap")
    return acceso("atlas-vtt") ? { md: `![[${f.path}]]` } : { manca: "Atlas VTT (solo su computer)" };
  if (/\.excalidraw(\.md)?$/.test(f.path))
    return acceso("obsidian-excalidraw-plugin") ? { md: `![[${f.path}]]` } : { manca: "Excalidraw" };
  if (acceso("zoom-map") && f.extension !== "canvas")
    return { md: "```zoommap\nimage: " + f.path + "\nheight: 420px\nminZoom: 0.05\nmaxZoom: 8\n```" };
  return { md: `![[${f.path}]]` };
}

export function Mappa({ p, path }: { p: Nucleo; path: string }) {
  const nota = p.indice.nota(path),
    dove = destinazione(nota?.fm.mappa);
  if (!nota || !dove) return null;
  const f = p.app.metadataCache.getFirstLinkpathDest(dove, path),
    come = f && comeMappa(p, f);
  return (
    <div class="gdr-mappa">
      <div class="gdr-testa">
        <b>Mappa</b>
        <div class="gdr-riga">
          {f && (
            <button class="gdr-lieve" onClick={() => void p.note.apri(f, true)}>
              <Icona nome="maximize-2" /> Apri
            </button>
          )}
          <button
            class="gdr-x clickable-icon"
            aria-label="Togli la mappa"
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
      ) : (
        <Md p={p} testo={come.md} path={path} />
      )}
    </div>
  );
}
