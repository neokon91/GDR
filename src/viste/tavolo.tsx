import type { TFile } from "obsidian";
import { useEffect, useState } from "preact/hooks";
import { eImmagine } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";

/** Ridisegna quando in Atlas cambia la mappa aperta, o quello che vedono i giocatori. */
export function useAtlas(p: Nucleo) {
  const [, setN] = useState(0);
  const { api } = p.atlas;
  useEffect(() => p.atlas.ascolta(() => setN((x) => x + 1)), [api]);
}

/** Dalla nota al tavolo di Atlas: solo quello che questa nota può fare, e niente se Atlas non c'è. */
export function Tavolo({ p, nota, img }: { p: Nucleo; nota: Nota; img: TFile | null }) {
  useAtlas(p);
  if (!p.atlas.api) return null;
  const mappa = p.note.risolvi(nota.fm.mappa, nota.file.path);
  const scena = mappa && eImmagine(mappa.path) ? mappa : null;
  const token = !!p.config.modulo?.statblock[nota.tipo];
  const pronta = mappa?.extension === "atlasmap" ? mappa : null;
  const luoghi = nota.tipo === "luogo" && mappa ? p.atlas.suoiLuoghi(nota).length : 0;
  if (!token && !scena && !pronta && !img && !luoghi) return null;
  return (
    <div class="gdr-riga gdr-tavolo">
      {token && (
        <button class="gdr-piccolo" onClick={() => void p.atlas.aggiornaToken(nota)}>
          <Icona nome="circle-user" /> Token in Atlas
        </button>
      )}
      {scena && (
        <button class="gdr-piccolo" onClick={() => void p.atlas.scena(nota, scena)}>
          <Icona nome="map" /> Gioca questa mappa in Atlas
        </button>
      )}
      {pronta && (
        <button class="gdr-piccolo" onClick={() => void p.note.apri(pronta, true)}>
          <Icona nome="map" /> Apri la mappa in Atlas
        </button>
      )}
      {luoghi > 0 && (
        <button
          class="gdr-piccolo"
          title="Scegli sulla mappa dove sta ognuno dei luoghi che contiene"
          onClick={() => void p.atlas.segnaposti(nota)}
        >
          <Icona nome="map-pinned" /> Metti i luoghi sulla mappa
        </button>
      )}
      {img && (
        <button class="gdr-piccolo" onClick={() => void p.atlas.mostra(img)}>
          <Icona nome="monitor" /> Mostra ai giocatori
        </button>
      )}
      {img && p.atlas.mostrata && (
        <button class="gdr-lieve gdr-piccolo" onClick={() => p.atlas.togliDalloSchermo()}>
          <Icona nome="monitor-off" /> Togli dallo schermo
        </button>
      )}
    </div>
  );
}
