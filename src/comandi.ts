/** @file Comandi della tavolozza, voci dei menu contestuali e collegamenti esterni. */
import { Notice, TFile, type Editor } from "obsidian";
import { FinestraAccampamento } from "./finestre/accampamento";
import { FinestraAppunto } from "./finestre/appunto";
import { FinestraCampagna } from "./finestre/campagna";
import { FinestraCompila } from "./finestre/compila";
import { FinestraCreazione } from "./finestre/creazione";
import { FinestraGenera } from "./finestre/genera";
import { FinestraGiocatori } from "./finestre/giocatori";
import { FinestraLibro } from "./finestre/libro";
import { FinestraMazzo } from "./finestre/mazzo";
import { FinestraProprio } from "./finestre/proprio";
import { FinestraTema } from "./finestre/tema";
import type Nucleo from "./main";

/** Paragrafo in cui si trova il cursore. I blocchi di codice sono esclusi. */
function paragrafo(editor: Editor): string {
  let da = editor.getCursor().line,
    a = da;
  const piena = (n: number) => n >= 0 && n < editor.lineCount() && !!editor.getLine(n).trim();
  if (!piena(da)) return "";
  while (piena(da - 1)) da--;
  while (piena(a + 1)) a++;
  const t = Array.from({ length: a - da + 1 }, (_, i) => editor.getLine(da + i)).join("\n");
  return /^\s*(`{3,}|~{3,}|---)/m.test(t) ? "" : t.trim();
}

/** Registra i comandi, le voci dei menu e gli URI `obsidian://gdr`. */
export function registraComandi(p: Nucleo) {
  p.registerObsidianProtocolHandler("gdr", ({ apri = "home", testo = "" }) => {
    const che = Object.hasOwn(p.daFuori, apri) ? p.daFuori[apri] : undefined;
    if (che) p.app.workspace.onLayoutReady(() => void che.fai(testo));
    else new Notice(`Collegamento non riconosciuto: «${apri}».`);
  });
  const comando = (id: string, name: string, callback: () => unknown, icon?: string) =>
    p.addCommand({ id, name, ...(icon && { icon }), callback: () => void callback() });
  comando("home", "Apri la Home", () => p.apriHome());
  comando("gestione", "Apri la gestione del mondo", () => p.gestione.apri());
  comando("tema", "Cambia tema", () => new FinestraTema(p).open());
  comando("app", "Modalità app: attiva o disattiva", () => p.interfaccia.cambia(!p.dati.app));
  comando("crea", "Crea una nota", () => p.finestraCrea(), "file-plus");
  comando("genera", "Generatori", () => new FinestraGenera(p).open());
  comando("campagna", "Nuova campagna", () => new FinestraCampagna(p).open());
  comando("personaggio", "Creazione guidata di un personaggio", () => new FinestraCreazione(p).open());
  comando("sessione", "Nuova sessione", () => p.sessioni.nuova());
  comando("appunto", "Appunto rapido nella sessione in corso", () => new FinestraAppunto(p).open(), "sticky-note");
  comando("gioca", "Apri la sessione in corso", () => p.sessioneInCorso());
  comando("scontro", "Nuovo scontro", () => p.scontri.nuovo(null));
  comando("tempo", "Avanza il tempo", () => p.tempo.chiedi());
  p.addCommand({
    id: "scheda",
    name: "Ripristina la scheda di questa nota",
    checkCallback: (prova) => {
      const f = p.app.workspace.getActiveFile();
      if (!f || !p.note.senzaScheda(f)) return false;
      if (!prova) void p.note.ridaiScheda(f);
      return true;
    },
  });
  p.registerEvent(
    p.app.workspace.on("file-menu", (m, f) => {
      if (!(f instanceof TFile) || f.extension !== "md" || f.path.startsWith("_gdr/")) return;
      const voce = (titolo: string, fai: () => unknown) =>
        m.addItem((i) =>
          i
            .setTitle(titolo)
            .setIcon("layout-list")
            .onClick(() => void fai()),
        );
      if (p.note.senzaScheda(f)) voce("Ripristina la scheda", () => p.note.ridaiScheda(f));
      else if (!p.indice.nota(f.path)) voce("Assegna un tipo", () => p.finestraCrea(f.basename, f));
    }),
  );
  p.registerEvent(
    p.app.workspace.on("editor-menu", (m, editor, vista) => {
      const f = vista.file,
        brano = editor.getSelection().trim() || paragrafo(editor);
      if (!f || !brano || !p.indice.nota(f.path)) return;
      m.addItem((i) =>
        i
          .setTitle("Mostra ai giocatori")
          .setIcon("eye")
          .onClick(() => void p.sito.mostra(f, brano)),
      );
    }),
  );
  p.addCommand({
    id: "mostra-brano",
    name: "Mostra ai giocatori il testo selezionato",
    editorCheckCallback: (prova, editor, vista) => {
      const f = vista.file,
        brano = editor.getSelection().trim() || paragrafo(editor);
      if (!f || !brano || !p.indice.nota(f.path)) return false;
      if (!prova) void p.sito.mostra(f, brano);
      return true;
    },
  });
  p.addCommand({
    id: "elenco",
    name: "Inserisci un elenco filtrato",
    editorCallback: (editor) => editor.replaceSelection("\n```gdr-elenco\n```\n"),
  });
  p.addCommand({
    id: "regia",
    name: "Apri la sessione sulla mappa di Atlas",
    checkCallback: (prova) => {
      if (!p.atlas.api) return false;
      if (!prova) void p.atlas.regia();
      return true;
    },
  });
  comando("accampamento", "Accampamento del gruppo", () => new FinestraAccampamento(p).open());
  comando("consulta", "Apri il catalogo", () => p.contenuti.consulta());
  comando("importa-avventura", "Importa un'avventura", () => p.pacchi.scegli());
  comando("contenuto", "Aggiungi un contenuto al catalogo", () => new FinestraProprio(p).open());
  comando("annulla", "Annulla l'ultima modifica di una scheda", () => p.annulla.ultima());
  comando("riepilogo", "Stampa l'ultima sessione per chi conduce", () => p.riepiloghi.genera());
  comando("azgaar", "Mappa di Azgaar: importa o aggiorna", () => p.finestraAzgaar());
  comando("carte", "Carte da stampare", () => new FinestraMazzo(p).open());
  comando("schermo", "Apri lo schermo dei giocatori", () => p.platea.apri());
  comando("giocatori", "Per i giocatori: sito, bacheca, schermo, pagine", () => new FinestraGiocatori(p).open());
  comando("libro", "Libro del mondo, da stampare", () => new FinestraLibro(p).open());
  comando("sito", "Aggiorna il sito dei giocatori", () => p.sito.genera());
  comando("pagine", "Crea le pagine personali dei giocatori", () => p.pagine.chiedi(p.pagine.giocanti()));
  p.addCommand({
    id: "tipo",
    name: "Assegna un tipo a questa nota",
    checkCallback: (prova) => {
      const f = p.app.workspace.getActiveFile();
      const si = f?.extension === "md" && !p.indice.nota(f.path);
      if (si && !prova) p.finestraCrea(f.basename, f);
      return si;
    },
  });
  p.addCommand({
    id: "modifica",
    name: "Modifica i campi di questa nota",
    icon: "pencil-line",
    checkCallback: (prova) => {
      const f = p.app.workspace.getActiveFile();
      const n = f && p.indice.nota(f.path);
      if (n && !prova) new FinestraCompila(p, n.file.path).open();
      return !!n;
    },
  });
  p.addCommand({
    id: "collega",
    icon: "link",
    name: "Collega questa nota",
    checkCallback: (prova) => {
      const f = p.app.workspace.getActiveFile();
      const n = f && p.indice.nota(f.path);
      if (n && !prova) p.legami.collega(n);
      return !!n;
    },
  });
}
