/** @file Stato della mappa attiva in Atlas. */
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
  const api = !!p.atlas.api;
  const mappa = p.note.risolvi(nota.fm.mappa, nota.file.path);
  const scena = api && mappa && eImmagine(mappa.path) ? mappa : null;
  const token = api && !!p.config.modulo?.statblock[nota.tipo];
  const pronta = api && mappa?.extension === "atlasmap" ? mappa : null;
  const luoghi = api && nota.tipo === "luogo" && mappa ? p.atlas.suoiLuoghi(nota).length : 0;
  if (!token && !scena && !pronta && !luoghi && !(img && p.atlas.conMappa)) return null;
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
          title="Indica sulla mappa la posizione dei luoghi"
          onClick={() => void p.atlas.segnaposti(nota)}
        >
          <Icona nome="map-pinned" /> Metti i luoghi sulla mappa
        </button>
      )}
      {img && p.atlas.conMappa && (
        <button class="gdr-piccolo" onClick={() => void p.atlas.mostra(img)}>
          <Icona nome="picture-in-picture" /> Mostra sopra la mappa
        </button>
      )}
      {img && p.atlas.mostrata && (
        <button class="gdr-lieve gdr-piccolo" onClick={() => p.atlas.togliDalloSchermo()}>
          <Icona nome="monitor-off" /> Rimuovi da sopra la mappa
        </button>
      )}
    </div>
  );
}
