import { ItemView, type WorkspaceLeaf } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { racconta } from "../dadi";
import type Nucleo from "../main";
import { nomeFile } from "../modello";
import { leggiBlocco, testo } from "../motore";
import { Icona, LinkNota, Md, Minaccia, Sezione, useMondo } from "./comuni";
import { voci } from "./sessione";

export const VISTA_HOME = "gdr-home";
export class VistaHome extends ItemView {
  constructor(leaf: WorkspaceLeaf, private p: Nucleo) { super(leaf); }
  getViewType() { return VISTA_HOME; }
  getDisplayText() { return this.p.dati.mondo || "Il tuo mondo"; }
  getIcon() { return "globe"; }
  async onOpen() { this.contentEl.empty(); render(<Home p={this.p} />, this.contentEl); }
  async onClose() { render(null, this.contentEl); }
}

function Home({ p }: { p: Nucleo }) {
  const n = useMondo(p), [cerca, setCerca] = useState(""), [aperto, setAperto] = useState<string[]>([]);
  const ultima = p.dati.mondo ? p.indice.ultimaSessione() : null;
  // I fili lasciati aperti dall'ultima sessione stanno nel suo blocco: si leggono dal file.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      let out: string[] = [];
      if (ultima) try { const d = leggiBlocco(await p.app.vault.cachedRead(ultima.file), "sessione") ?? {}; out = [...voci(d.scene, "fatta"), ...voci(d.segreti, "svelato")].filter((v) => !v.si).map((v) => p.senzaLink(v.testo)); } catch { /* il blocco lo dice da sé, nella sua nota */ }
      if (vivo) setAperto(out);
    })();
    return () => { vivo = false; };
  }, [ultima?.file.path, n]);
  if (!p.dati.mondo) return <PrimoAvvio p={p} />;
  const svelate = p.indice.tutte().filter((x) => x.fm.svelata === true).length;
  const q = cerca.trim().toLowerCase(), trovate = q ? p.indice.tutte().filter((x) => x.nome.toLowerCase().includes(q)).slice(0, 12) : [];
  const minacce = p.indice.minacce().filter((m) => m.passi < m.totali), daScrivere = p.indice.daScrivere().slice(0, 8), recenti = p.indice.recenti(8);
  return (
    <div class="gdr gdr-home">
      <header><h1>{p.dati.mondo}</h1>
        <div class="gdr-riga"><button class="mod-cta" onClick={() => void (ultima ? p.apri(ultima.file) : p.nuovaSessione())}><Icona nome="dices" /> {ultima ? ultima.nome : "Prepara la prima sessione"}</button>
          <button onClick={() => p.finestraCrea()}><Icona nome="plus" /> Crea</button>{p.vociDelGioco().length > 0 && <button onClick={() => p.consulta()}><Icona nome="book-open" /> Consulta</button>}{svelate > 0 && <button onClick={() => void p.generaSito()}><Icona nome="share-2" /> Sito dei giocatori <small>{svelate}</small></button>}</div></header>
      <input type="search" aria-label="Cerca nel mondo" placeholder="Cerca un nome, o scrivine uno nuovo" value={cerca} onInput={(e) => setCerca(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key !== "Enter" || !q) return; const prima = trovate[0]; if (prima) void p.apri(prima.file); else p.finestraCrea(cerca); setCerca(""); }} />
      {q ? <div class="gdr-elenco">{trovate.map((x) => <LinkNota key={x.file.path} p={p} nota={x} />)}{nomeFile(cerca) && <button class="gdr-lieve" onClick={() => { p.finestraCrea(cerca); setCerca(""); }}><Icona nome="plus" /> Crea «{cerca.trim()}»</button>}</div> : <div class="gdr-colonne">
        <Sezione titolo="Ultime note">{recenti.length ? <div class="gdr-elenco">{recenti.map((x) => <LinkNota key={x.file.path} p={p} nota={x} />)}</div> : <p class="gdr-piano">Il mondo è vuoto. Comincia da un luogo.</p>}</Sezione>
        <Sezione titolo="In sospeso">
          {minacce.map((m) => <Minaccia key={m.file.path} p={p} m={m} />)}
          {aperto.length > 0 && <ul>{aperto.slice(0, 6).map((t, i) => <li key={i}>{t}</li>)}</ul>}
          {!minacce.length && !aperto.length && <p class="gdr-piano">Qui compaiono le minacce che avanzano e i fili lasciati aperti dall'ultima sessione.</p>}</Sezione>
        {daScrivere.length > 0 && <Sezione titolo="Nominati, ma non ancora scritti"><div class="gdr-riga">{daScrivere.map((d) => <button key={d.nome} onClick={() => p.finestraCrea(d.nome)}>{d.nome}</button>)}</div></Sezione>}
        <Dadi p={p} />
        <Tabelle p={p} />
      </div>}
    </div>
  );
}

export function Tabelle({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const tt = p.indice.diTipo("tabella").sort((a, b) => a.nome.localeCompare(b.nome)), [ultima, setUltima] = useState("");
  if (!tt.length) return null;
  const e = p.esiti.get(ultima);
  return (
    <Sezione titolo="Tabelle"><div class="gdr-riga">{tt.map((t) => <button key={t.file.path} class="gdr-piccolo" onClick={() => void p.tiraSu(t.file.path).then(() => setUltima(t.file.path))}>{t.nome}</button>)}</div>
      {e && <div class="gdr-riga"><Md p={p} testo={e.testo} path={ultima} classe="gdr-esito" />{prendi && <button class="gdr-piccolo" onClick={() => prendi(e.testo)}>Nelle note</button>}</div>}</Sezione>
  );
}

function Dadi({ p }: { p: Nucleo }) {
  const base = p.modulo?.dado ?? "1d20", [f, setF] = useState(base);
  return (
    <Sezione titolo="Dadi">
      <form class="gdr-riga" onSubmit={(e) => { e.preventDefault(); p.tira(f); }}><input type="text" aria-label="Formula dei dadi" value={f} onInput={(e) => setF(e.currentTarget.value)} /><button type="submit">Tira</button></form>
      <div class="gdr-riga">{["1d4", "1d6", "1d8", "1d10", "1d12", "1d20", "1d100"].map((d) => <button key={d} class="gdr-piccolo" onClick={() => p.tira(d)}>{d.slice(1)}</button>)}</div>
      <ol class="gdr-tiri">{p.tiri.map((t) => <li key={t.id}><b>{t.totale}</b> <span>{t.nome || t.formula}{t.esito === null ? "" : t.esito ? " · riesce" : " · fallisce"}</span> <small>{racconta(t)}</small></li>)}</ol>
    </Sezione>
  );
}

/** Tre domande, tre note già collegate. Tutto si può saltare tranne il nome del mondo. */
function PrimoAvvio({ p }: { p: Nucleo }) {
  const [mondo, setMondo] = useState(""), [gioco, setGioco] = useState(""), [luogo, setLuogo] = useState(""), [chi, setChi] = useState(""), [guaio, setGuaio] = useState(""), [via, setVia] = useState(false);
  const parti = async (e: Event) => { e.preventDefault(); if (!mondo.trim() || via) return; setVia(true); try { await p.comincia({ mondo, gioco, luogo, chi, guaio }); } finally { setVia(false); } };
  const riga = (id: string, etichetta: string, aiuto: string, v: string, set: (t: string) => void) => (
    <label htmlFor={id}><b>{etichetta}</b><input id={id} type="text" placeholder={aiuto} value={v} onInput={(e) => set(e.currentTarget.value)} /></label>);
  return (
    <form class="gdr gdr-home gdr-avvio" onSubmit={(e) => void parti(e)}>
      <h1>Cominciamo</h1>
      {riga("gdr-mondo", "Come si chiama il tuo mondo?", "Anche provvisorio: si cambia quando vuoi", mondo, setMondo)}
      <label htmlFor="gdr-gioco"><b>A che gioco giocate?</b><select id="gdr-gioco" class="dropdown" value={gioco} onChange={(e) => setGioco(e.currentTarget.value)}><option value="">Nessuno, o lo decido dopo</option>{p.moduli.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
      <h2>Il primo pezzo di mondo</h2><p class="gdr-piano">Quello che lasci vuoto lo scrivi dopo.</p>
      {riga("gdr-luogo", "Un luogo dove succede qualcosa", "Un porto, una stazione, un bosco", luogo, setLuogo)}
      {riga("gdr-chi", "Qualcuno che vive lì", "Solo il nome", chi, setChi)}
      {riga("gdr-guaio", "Che cosa sta per andare storto?", "In poche parole", guaio, setGuaio)}
      <button type="submit" class="mod-cta" disabled={!mondo.trim() || via}>Crea il mondo</button>
    </form>
  );
}
