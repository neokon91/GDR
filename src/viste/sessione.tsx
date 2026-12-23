import type { ComponentChildren } from "preact";
import { Notice } from "obsidian";
import { useState } from "preact/hooks";
import type Nucleo from "../main";
import { aggiungi, lista, oggetto, rendi, testo, type Dati } from "../motore";
import { Tabelle } from "./home";
import { Svela } from "./scheda";
import { Aggiungi, Icona, LinkNota, Md, Minaccia, Sezione, useMondo } from "./comuni";

const FASI = [["prepara", "Prepara"], ["gioca", "Gioca"], ["chiudi", "Chiudi"]] as const;
type Voce = { testo: string; si: boolean; i: number; semplice: boolean };
/** Una voce può essere scritta a mano anche come semplice testo. */
export const voci = (v: unknown, spunta: string): Voce[] => lista(v).map((x, i) => ({ testo: typeof x === "object" ? testo(oggetto(x).testo) : testo(x), si: oggetto(x)[spunta] === true, i, semplice: typeof x !== "object" || x === null }));

export const RIASSUNTO = `**{{titolo}}**
{{#each fatte}}
- {{testo}}
{{/each}}
{{#if svelati}}

Avete scoperto che:
{{#each svelati}}
- {{testo}}
{{/each}}
{{/if}}`;

/** Il riassunto per i giocatori: solo ciò che il DM ha spuntato. */
export const riassumi = (titolo: string, dati: Dati, indizi: string[] = []) => rendi(RIASSUNTO, { titolo, fatte: voci(dati.scene, "fatta").filter((s) => s.si), svelati: [...voci(dati.segreti, "svelato").filter((s) => s.si), ...indizi.map((testo) => ({ testo }))] }).trim();

function Elenco({ p, path, titolo, chiave, spunta, tutte, nuova, children }: { p: Nucleo; children?: ComponentChildren; path: string; titolo: string; chiave: string; spunta: string; tutte: Voce[]; nuova?: string }) {
  return (
    <Sezione titolo={titolo}>
      {tutte.map((v) => (
        <div key={v.i} class={`gdr-voce ${v.si ? "gdr-fatta" : ""}`}>
          <input type="checkbox" checked={v.si} aria-label={v.testo} onChange={(e) => { const si = e.currentTarget.checked; void p.cambiaBlocco(path, "sessione", (d) => { if (v.semplice) d.setIn([chiave, v.i], d.createNode({ testo: v.testo, [spunta]: si })); else d.setIn([chiave, v.i, spunta], si); }); }} />
          <Md p={p} testo={v.testo} path={path} />
          {nuova && <button class="gdr-x clickable-icon" aria-label={`Togli: ${v.testo}`} onClick={() => void p.cambiaBlocco(path, "sessione", (d) => { d.deleteIn([chiave, v.i]); })}><Icona nome="x" /></button>}
        </div>))}
      {children || (!tutte.length && !nuova && <p class="gdr-piano">Niente qui.</p>)}
      {nuova && <Aggiungi p={p} id={path + chiave} etichetta={nuova} fatto={(t) => void p.cambiaBlocco(path, "sessione", (d) => aggiungi(d, chiave, { testo: t, [spunta]: false }))} />}
    </Sezione>
  );
}

export function Sessione({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  // La fase è solo la scheda aperta: resta su questo dispositivo, non nella nota.
  const [fase, setFase] = useState(p.fase(path));
  const nota = p.indice.nota(path);
  if (errore) return <div class="gdr"><p class="gdr-errore">Questo blocco ha un errore di scrittura, quindi non lo tocco: {errore}</p></div>;
  if (!nota) return <p class="gdr-piano">Preparo la sessione…</p>;
  const scene = voci(dati.scene, "fatta"), segreti = voci(dati.segreti, "svelato"), note = lista(dati.note).map(testo);
  const inGioco = p.indice.legami(nota).filter((l) => l.relazione.id === "in_gioco" && !l.inversa), minacce = p.indice.minacce();
  const indizi = inGioco.flatMap((l) => (l.altra?.tipo === "indizio" ? [l.altra] : []));
  const riassunto = () => riassumi(nota.nome, dati, indizi.filter((n) => n.fm.svelato === true).map((n) => n.nome));
  const restano = [...scene, ...segreti].filter((v) => !v.si);
  return (
    <div class="gdr gdr-sessione">
      <div class="gdr-schede" role="tablist">{FASI.map(([k, t]) => <button key={k} role="tab" aria-selected={fase === k} onClick={() => { p.ricordaFase(path, k); setFase(k); }}>{t}</button>)}</div>
      {fase === "prepara" && <>
        <Sezione titolo="Come si apre"><textarea rows={3} aria-label="Scena d'apertura" placeholder="La prima cosa che i giocatori vedono, sentono o devono affrontare" value={testo(dati.apertura)} onChange={(e) => { const t = e.currentTarget.value.trim(); void p.cambiaBlocco(path, "sessione", (d) => { if (t) d.set("apertura", t); else d.delete("apertura"); }); }} /></Sezione>
        <Elenco p={p} path={path} titolo="Scene possibili" chiave="scene" spunta="fatta" tutte={scene} nuova="Una scena che potrebbe succedere" />
        <Elenco p={p} path={path} titolo="Segreti e indizi" chiave="segreti" spunta="svelato" tutte={segreti} nuova="Qualcosa che potrebbero scoprire" />
        <Sezione titolo="Chi e cosa serve"><div class="gdr-riga">{inGioco.map((l) => <span key={l.link} class="gdr-pastiglia">{l.altra ? <LinkNota p={p} nota={l.altra} da={path} /> : l.link}<button class="gdr-x clickable-icon" aria-label={`Togli ${l.altra?.nome ?? l.link}`} onClick={() => void p.scollega(l)}><Icona nome="x" /></button></span>)}
          <button onClick={() => p.collega(nota)}><Icona nome="plus" /> Aggiungi</button></div></Sezione>
      </>}
      {fase === "gioca" && <>
        {testo(dati.apertura) && <blockquote><Md p={p} testo={testo(dati.apertura)} path={path} /></blockquote>}
        {inGioco.length > 0 && <div class="gdr-riga">{inGioco.flatMap((l) => (l.altra ? [<span key={l.link} class="gdr-pastiglia"><LinkNota p={p} nota={l.altra} da={path} /></span>] : []))}</div>}
        <Elenco p={p} path={path} titolo="Scene" chiave="scene" spunta="fatta" tutte={scene} />
        <Elenco p={p} path={path} titolo="Svelato ai giocatori" chiave="segreti" spunta="svelato" tutte={segreti}>{indizi.length > 0 && indizi.map((n) => <div key={n.file.path} class={`gdr-voce ${n.fm.svelato === true ? "gdr-fatta" : ""}`}><input type="checkbox" checked={n.fm.svelato === true} aria-label={n.nome} onChange={(e) => { const si = e.currentTarget.checked; void p.cambiaFm(n.file, (fm) => { fm.svelato = si; }); }} /><div><LinkNota p={p} nota={n} da={path} /></div></div>)}</Elenco>
        {minacce.length > 0 && <Sezione titolo="Minacce">{minacce.map((m) => <Minaccia key={m.file.path} p={p} m={m} />)}</Sezione>}
        <div class="gdr-riga"><button onClick={() => void p.nuovoScontro(nota)}><Icona nome="swords" /> Comincia uno scontro</button></div>
        <Tabelle p={p} prendi={(t) => void p.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "note", t))} />
        <Sezione titolo="Note rapide">{note.map((n, i) => <Md key={i + n} p={p} testo={n} path={path} classe="gdr-nota" />)}
          <Aggiungi p={p} id={path + "note"} etichetta="Che cosa è successo?" fatto={(t) => void p.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "note", t))} /></Sezione>
      </>}
      {fase === "chiudi" && <>
        <Sezione titolo="Da mandare ai giocatori">{scene.some((s) => s.si) || segreti.some((s) => s.si) || indizi.some((n) => n.fm.svelato === true) ? <><Md p={p} testo={riassunto()} path={path} classe="gdr-riassunto" /><button onClick={() => void navigator.clipboard.writeText(p.senzaLink(riassunto())).then(() => new Notice("Riassunto copiato."), () => new Notice("Non riesco a copiare: seleziona il testo a mano."))}><Icona nome="copy" /> Copia</button></>
          : <p class="gdr-piano">Spunta scene e segreti mentre giochi: qui trovi il riassunto, senza quello che non hanno scoperto.</p>}<Svela p={p} path={path} senzaTesto /></Sezione>
        {minacce.length > 0 && <Sezione titolo="Che cosa si è mosso nel frattempo?">{minacce.map((m) => <Minaccia key={m.file.path} p={p} m={m} />)}</Sezione>}
        <Sezione titolo="Resta aperto">{restano.length ? <ul>{restano.map((v, i) => <li key={i}><Md p={p} testo={v.testo} path={path} /></li>)}</ul> : <p class="gdr-piano">Tutto chiuso.</p>}
          <button class="mod-cta" onClick={() => void p.nuovaSessione({ scene: scene.filter((s) => !s.si), segreti: segreti.filter((s) => !s.si) })}>Prepara la prossima sessione</button></Sezione>
      </>}
    </div>
  );
}
