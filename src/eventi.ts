/** @file Eventi di Obsidian e di Atlas a cui reagisce il plugin. */
import { TFile, TFolder } from "obsidian";
import { nomeFile } from "./cuore/modello";
import type Nucleo from "./main";
import { segueIlClic } from "./servizi/cursore";

/** Aggiorna la cartella di destinazione dei tipi dopo una ridenominazione o uno spostamento. */
function cartellaSpostata(p: Nucleo, path: string, prima: string) {
  const suoi = p.config.modello.tipi.filter((t) => t.cartella === prima);
  if (!suoi.length) return;
  for (const t of suoi) p.dati.cartelle[t.id] = t.cartella = path;
  void p.salva();
}
function fileRinominato(p: Nucleo, f: TFile, prima: string) {
  p.manutenzione.rinominata(f, prima);
  p.scene.rinominata(f, prima);
  void p.atlas.rinominata(f, prima);
  p.campagne.rinominata(prima, f.path);
  p.platea.rinominata(prima, f.path);
  p.azgaar.rinominato(f, prima);
  p.contenuti.rileggiPresto();
  p.mazzo.rinominata(prima, f.path);
  p.master.rinominata(prima, f.path);
  // Il nome del mondo coincide con quello della sua nota.
  const nota = p.indice.nota(prima) ?? p.indice.nota(f.path);
  if (nota?.tipo === "mondo" && f.basename !== nomeFile(p.dati.mondo)) {
    p.dati.mondo = f.basename;
    void p.salva();
  }
}

/** Eventi attivi dal caricamento del plugin. */
export function registraEventi(p: Nucleo) {
  const { metadataCache, vault, workspace } = p.app;
  p.registerEvent(
    metadataCache.on("changed", (f) => {
      p.cambiato();
      p.scene.segui(f);
      p.contenuti.rileggiPresto();
    }),
  );
  p.registerEvent(
    metadataCache.on("resolved", () => {
      p.cambiato();
      // Su un nuovo dispositivo le note sono sincronizzate progressivamente e il mondo può risultare disponibile in
      // seguito.
      if (p.pronto) void p.integrita.riconosci();
    }),
  );
  p.registerEvent(
    vault.on("delete", () => {
      p.contenuti.rileggiPresto();
      p.cambiato();
    }),
  );
  p.registerEvent(
    vault.on("rename", (f, prima) => {
      if (f instanceof TFolder) cartellaSpostata(p, f.path, prima);
      if (f instanceof TFile) fileRinominato(p, f, prima);
      p.cambiato();
    }),
  );
  p.registerEvent(
    vault.on("modify", (f) => {
      if (f instanceof TFile) void p.azgaar.cambiato(f);
    }),
  );
  // Atlas può essere attivato o disattivato dopo l'avvio del plugin.
  for (const e of ["atlas-vtt:api-ready", "atlas-vtt:api-unload"])
    p.registerEvent(
      workspace.on(e as "quit", () => {
        void p.atlas.preparaModelli();
        p.atlas.menuDeiToken();
        p.avvisa();
      }),
    );
  // Atlas mostra il proprio pannello all'apertura di una nota o al cambio di layout.
  for (const e of ["layout-change", "file-open", "atlas-vtt:statblock-panel-changed"])
    p.registerEvent(workspace.on(e as "layout-change", () => p.atlas.togliDoppioni()));
  p.registerEvent(workspace.on("layout-change", () => p.atlas.smetteDiAspettare()));
}

/** Eventi che richiedono il layout completo: prima segnalerebbero ogni file già presente nel vault. */
export function registraEventiDelLayout(p: Nucleo) {
  const { metadataCache, vault, workspace } = p.app;
  p.registerEvent(metadataCache.on("changed", (f) => p.profili.segui(f)));
  p.registerEvent(
    vault.on("create", (f) => {
      if (f instanceof TFile) void p.atlas.nata(f);
    }),
  );
  p.registerEvent(
    workspace.on("file-open", (f) => {
      if (f) p.note.accogli(f);
      void p.note.riordina(f);
    }),
  );
  p.registerEvent(workspace.on("active-leaf-change", () => p.note.guarda()));
}
/** Eventi delle finestre, attivi al termine dell'avvio. */
export function registraEventiDelleFinestre(p: Nucleo) {
  const { workspace } = p.app;
  p.registerEvent(
    workspace.on("window-open", (w) => {
      p.interfaccia.colora(w.doc.body);
      segueIlClic(p, w.doc);
    }),
  );
  p.registerEvent(workspace.on("layout-change", () => p.interfaccia.maiVuota()));
}
