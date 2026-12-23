import { Menu } from "obsidian";
import { useState } from "preact/hooks";
import type Nucleo from "../main";
import { destinazione, type Campo } from "../modello";
import { oggetto, rendi, rendiCompleto, testo } from "../motore";
import { Mappa } from "./mappa";
import { CampoNota, Icona, Md, useMondo } from "./comuni";

const VUOTO: Record<Campo["tipo"], unknown> = { testo: "", numero: null, si_no: false, scelta: null };
const pieno = (v: unknown) => v !== undefined && v !== null && v !== "";

/** La scheda di una nota: solo i campi che servono, gli altri dietro «Aggiungi»; sotto, la parte del gioco. */
export function Scheda({ p, path }: { p: Nucleo; path: string }) {
  useMondo(p);
  const nota = p.indice.nota(path), tipo = nota && p.tipo(nota.tipo);
  if (!nota || !tipo) return <p class="gdr-piano">Questa nota non ha ancora un tipo: scrivi <code>tipo: luogo</code> nelle proprietà.</p>;
  const presenti = tipo.campi.filter((c) => Object.hasOwn(nota.fm, c.chiave)), assenti = tipo.campi.filter((c) => !Object.hasOwn(nota.fm, c.chiave));
  // Un link vuoto per Obsidian è la nota stessa: senza immagine non si cerca niente.
  const dove = destinazione(nota.fm.immagine), img = dove ? p.app.metadataCache.getFirstLinkpathDest(dove, path) : null;
  const altri = (e: MouseEvent) => {
    const m = new Menu();
    for (const c of assenti) m.addItem((i) => i.setTitle(c.etichetta).onClick(() => void p.cambiaFm(nota.file, (fm) => { fm[c.chiave] = VUOTO[c.tipo]; })));
    if (!img) m.addItem((i) => i.setTitle("Immagine").setIcon("image").onClick(() => p.scegliImmagine(nota.file)));
    if (!nota.fm.mappa) m.addItem((i) => i.setTitle("Mappa").setIcon("map").onClick(() => p.scegliMappa(nota.file)));
    m.showAtMouseEvent(e);
  };
  return (
    <div class="gdr gdr-scheda">
      <div class="gdr-testa"><span class="gdr-piano"><Icona nome={tipo.icona} /> {tipo.nome}</span>{tipo.domanda && <em>{tipo.domanda}</em>}</div>
      <div class={img ? "gdr-con-immagine" : ""}>
        {img && <img src={p.app.vault.getResourcePath(img)} alt={nota.nome} />}
        <div>
          <dl class="gdr-campi">{presenti.map((c) => (
            <div key={c.chiave}><dt>{c.etichetta}</dt><dd><CampoNota p={p} campo={c} chiave={c.chiave} valore={nota.fm[c.chiave]} path={path} />
              {!pieno(nota.fm[c.chiave]) && <button class="gdr-x clickable-icon" aria-label={`Togli ${c.etichetta}`} onClick={() => void p.cambiaFm(nota.file, (fm) => { delete fm[c.chiave]; })}><Icona nome="x" /></button>}</dd></div>))}</dl>
          {(assenti.length > 0 || !img || !nota.fm.mappa) && <button class="gdr-lieve" onClick={altri}><Icona nome="plus" /> Aggiungi</button>}
        </div>
      </div>
      <Mappa p={p} path={path} />
      <Gioco p={p} path={path} />
      <Svela p={p} path={path} />
      {!p.metaBind() && presenti.length > 0 && <p class="gdr-piano">Per modificare i campi da qui attiva il plugin Meta Bind.</p>}
    </div>
  );
}

/** La nota è dei giocatori solo se lo dici tu; anche allora esce solo la parte scritta per loro. */
export function Svela({ p, path, senzaTesto }: { p: Nucleo; path: string; senzaTesto?: boolean }) {
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const svelata = nota.fm.svelata === true;
  return (
    <div class="gdr-riga gdr-svela"><label><input type="checkbox" checked={svelata} onChange={(e) => { const si = e.currentTarget.checked; void p.cambiaFm(nota.file, (fm) => { if (si) fm.svelata = true; else delete fm.svelata; }); }} /> Nel sito dei giocatori</label>
      {svelata && !senzaTesto && !p.haSezioneGiocatori(nota.file) && <button class="gdr-piccolo" onClick={() => void p.scriviPerIGiocatori(nota.file)}>Scrivi che cosa ne sanno</button>}</div>
  );
}

function Gioco({ p, path }: { p: Nucleo; path: string }) {
  const [apri, setApri] = useState(p.aperte.has(path));
  const nota = p.indice.nota(path)!, m = p.modulo, campi = m?.campi[nota.tipo];
  if (!m || !campi?.length) return null;
  const dati = oggetto(oggetto(nota.fm.gioco)[m.id]), scritta = Object.values(dati).some(pieno), scheda = m.schede[nota.tipo];
  const cambia = () => { if (apri) p.aperte.delete(path); else p.aperte.add(path); setApri(!apri); };
  if (!scritta && !apri) return <button class="gdr-lieve" onClick={cambia}><Icona nome="plus" /> Dati di {m.nome}</button>;
  const tiri = (m.tiri[nota.tipo] ?? []).flatMap((t) => { const f = rendiCompleto(t.formula, dati); const r = t.riesce ? rendiCompleto(t.riesce, dati) : ""; return f && r !== null ? [{ nome: t.nome, f, r }] : []; });
  return (
    <div class="gdr-gioco">
      <div class="gdr-testa"><b>{m.nome}</b><button class="gdr-lieve" onClick={cambia}>{apri ? "Fatto" : "Modifica"}</button></div>
      {apri ? <dl class="gdr-campi gdr-fitti">{campi.map((c) => <div key={c.chiave}><dt>{c.etichetta}</dt><dd><CampoNota p={p} campo={c} chiave={`gioco.${m.id}.${c.chiave}`} valore={dati[c.chiave]} path={path} /></dd></div>)}</dl>
        : scheda ? <Md p={p} testo={rendi(scheda, Object.fromEntries(Object.entries(dati).filter(([, v]) => pieno(v))))} path={path} />
          : <p>{campi.filter((c) => pieno(dati[c.chiave])).map((c) => `${c.etichetta}: ${testo(dati[c.chiave])}`).join(" · ")}</p>}
      {!apri && tiri.length > 0 && <div class="gdr-riga">{tiri.map((t) => <button key={t.nome} onClick={() => p.tira(t.f, `${nota.nome}: ${t.nome}`, t.r)}>{t.nome} <small>{t.f}{t.r && ` ${t.r}`}</small></button>)}</div>}
    </div>
  );
}
