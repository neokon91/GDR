/** @file Azioni secondarie di una scheda: strumenti, generatori e allegati. */
import type { TFile } from "obsidian";
import type { Tipo } from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { testo } from "../cuore/valori";
import { FinestraCarattere } from "../finestre/carattere";
import { FinestraCreazione } from "../finestre/creazione";
import { FinestraDiceria } from "../finestre/diceria";
import { FinestraEsagoni } from "../finestre/esagoni";
import type { Azione } from "../finestre/scegli";
import { FinestraStemma } from "../finestre/stemma";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { soprannomi, SOPRANNOMI } from "./soprannomi";

type Contesto = {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  /** Immagine collegata alla nota. */
  img: TFile | null;
  /** Inserisce l'elenco delle stanze; assente se non previsto o già nella nota. */
  elencaStanze: (() => void) | null;
};

/** Azioni disponibili per una nota, nell'ordine in cui compaiono in «Aggiungi». */
export function azioniDella({ p, nota, tipo, img, elencaStanze }: Contesto): Azione[] {
  const { fm, file } = nota,
    path = file.path,
    stanze = fm.genere === tipo.stanze[0] ? null : elencaStanze,
    persona = nota.tipo === "personaggio",
    giocante = fm.genere === "giocante";
  const tutte: (Azione & { se: unknown })[] = [
    {
      se: tipo.uno,
      icona: "map",
      titolo: p.azgaar.registro ? "Aggiorna la mappa di Azgaar" : "Mappa di Azgaar",
      sotto: p.azgaar.diversa
        ? "Mappa modificata: aggiorna le note"
        : p.azgaar.registro
          ? "Aggiorna le note o riporta le modifiche nella mappa"
          : "Regni, città, culture e fedi diventano note",
      fai: () => p.finestraAzgaar(),
    },
    { se: stanze, icona: "door-open", titolo: "Stanze", sotto: "Elenco nella nota", fai: () => stanze?.() },
    {
      se: stanze && p.atlas.generatore && !p.note.risolvi(fm.mappa, path),
      icona: "wand-sparkles",
      titolo: "Mappa da Atlas",
      sotto: "Una pianta disegnata da Atlas, con le sue stanze",
      fai: () => p.atlas.genera(nota),
    },
    {
      se: nota.tipo === "missione",
      icona: "message-square-quote",
      titolo: "Diceria",
      sotto: "Come si viene a sapere della missione, e da chi",
      spicca: ["hidden", "open", ""].includes(testo(fm.status)),
      fai: () => new FinestraDiceria(p, nota).open(),
    },
    {
      se: true,
      icona: "table",
      titolo: "Elenco filtrato",
      sotto: "Una tabella delle note che rispondono a certe condizioni, sempre aggiornata",
      fai: () => void p.elenchi.inserisci(file, p.elenchi.legateA(nota)),
    },
    {
      se: p.esagoni.puo(nota) && !p.esagoni.ha(nota),
      icona: "hexagon",
      titolo: "Mappa a esagoni",
      sotto: "Esplorazione a caselle, con terreno e contenuti",
      spicca: true,
      fai: () => new FinestraEsagoni(p, nota).open(),
    },
    {
      se: persona && giocante,
      icona: "wand-sparkles",
      titolo: "Creazione guidata",
      sotto: "Classe, caratteristiche e carattere, con procedura guidata",
      spicca: giocante && !!p.config.modulo && !testo(p.qui.numeri(nota).classe),
      fai: () => new FinestraCreazione(p, nota).open(),
    },
    {
      se: persona && !giocante,
      icona: "dices",
      titolo: "Carattere a caso",
      sotto: "Paure, credenze, difetti, modi di fare",
      fai: () => new FinestraCarattere(p, nota).open(),
    },
    {
      se: tipo.orologio && !leggiOrologio(fm),
      icona: "clock",
      titolo: "Orologio",
      sotto: "Conto alla rovescia con un effetto a ogni passo",
      fai: () => void p.tempo.passi(nota, 6),
    },
    {
      se: tipo.scheda.immagine === "stemma" && (!img || fm.stemma),
      icona: "shield",
      titolo: "Stemma",
      sotto: fm.stemma ? "Cambia colori e figura" : "Generato dai dati della nota",
      fai: () => new FinestraStemma(p, nota).open(),
    },
    {
      se: tipo.voce && !soprannomi(nota).length,
      icona: "at-sign",
      titolo: "Soprannomi",
      sotto: "Altri nomi, riconosciuti nella ricerca e nei testi",
      fai: () => {
        p.schermo.chiede = { path, chiave: SOPRANNOMI };
        p.avvisa();
      },
    },
    {
      se: !img,
      icona: "image",
      titolo: "Immagine",
      sotto: "Dal vault o dal computer",
      fai: () => p.note.scegliImmagine(file),
    },
    {
      se: !fm.mappa,
      icona: "map",
      titolo: "Mappa",
      sotto: "Immagine, scena di Atlas o disegno",
      fai: () => p.note.scegliMappa(file),
    },
  ];
  return tutte.filter((a) => a.se).map(({ se: _, ...azione }) => azione);
}
