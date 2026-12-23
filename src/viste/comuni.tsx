import { Component, MarkdownRenderer, setIcon } from "obsidian";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Nota } from "../indice";
import type Nucleo from "../main";
import type { Campo } from "../modello";
import { testo } from "../motore";

export function Icona({ nome }: { nome: string }) {
  const r = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (r.current) { r.current.empty(); setIcon(r.current, nome); } }, [nome]);
  return <span class="gdr-icona" ref={r} aria-hidden="true" />;
}

/** Ridisegna quando il mondo cambia. */
export function useMondo(p: Nucleo): number {
  const [n, setN] = useState(0);
  useEffect(() => p.ascolta(() => setN((x) => x + 1)), [p]);
  return n;
}

/** Markdown reso da Obsidian: link, incorporati e i campi di Meta Bind funzionano come in una nota. */
export function Md({ p, testo: t, path, classe }: { p: Nucleo; testo: string; path: string; classe?: string }) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = r.current; if (!el) return;
    const c = new Component(); c.load(); el.empty();
    void MarkdownRenderer.render(p.app, t, el, path, c);
    return () => c.unload();
  }, [t, path]);
  return <div ref={r} class={classe} />;
}

export function LinkNota({ p, nota, da }: { p: Nucleo; nota: Nota; da?: string }) {
  const t = p.tipo(nota.tipo);
  return (
    <a class="gdr-link internal-link" href={nota.file.path} data-href={nota.file.path}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); void p.apri(nota.file, e.ctrlKey || e.metaKey); }}
      onMouseOver={(e) => p.app.workspace.trigger("hover-link", { event: e, source: "preview", hoverParent: p, targetEl: e.currentTarget, linktext: nota.file.path, sourcePath: da ?? "" })}>
      <Icona nome={t?.icona ?? "file"} /> {nota.nome}
    </a>
  );
}

const fra = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
/** Il campo come lo scrive Meta Bind. */
export function ingresso(c: Campo, chiave: string): string {
  const arg = c.tipo === "numero" ? "number(placeholder('—'))" : c.tipo === "si_no" ? "toggle"
    : c.tipo === "scelta" ? `inlineSelect(option(null, ${fra("scegli…")}), ${c.opzioni.map((o) => `option(${fra(o)})`).join(", ")})` : "text(placeholder('scrivi…'))";
  return `\`INPUT[${arg}:${chiave}]\``;
}
/** Un campo: modificabile con Meta Bind; senza, il suo valore (mai codice grezzo). */
export function CampoNota({ p, campo, chiave, valore, path }: { p: Nucleo; campo: Campo; chiave: string; valore: unknown; path: string }) {
  if (p.metaBind()) return <Md p={p} testo={ingresso(campo, chiave)} path={path} classe="gdr-ingresso" />;
  return <span>{typeof valore === "boolean" ? (valore ? "sì" : "no") : testo(valore) || "—"}</span>;
}

/** Un campo di testo con Invio: aggiunge e resta pronto per la voce dopo. */
export function Aggiungi({ p, id, etichetta, fatto }: { p: Nucleo; id: string; etichetta: string; fatto: (t: string) => void }) {
  const [t, setT] = useState(""), r = useRef<HTMLInputElement>(null);
  // Scrivere nella nota può ricreare il blocco: chi stava scrivendo ritrova il cursore qui.
  useEffect(() => { if (p.fuoco === id) { p.fuoco = ""; r.current?.focus(); } }, []);
  return (
    <form class="gdr-riga" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; p.fuoco = id; setT(""); fatto(t.trim()); }}>
      <input ref={r} type="text" aria-label={etichetta} placeholder={etichetta} value={t} onInput={(e) => setT(e.currentTarget.value)} /><button type="submit">Aggiungi</button>
    </form>
  );
}

export const Sezione = ({ titolo, children }: { titolo: string; children: ComponentChildren }) => <section class="gdr-sezione"><h4>{titolo}</h4>{children}</section>;

/** L'orologio di una minaccia, a spicchi. */
export function Orologio({ passi, totali }: { passi: number; totali: number }) {
  const p = (i: number) => { const a = (i / totali) * 2 * Math.PI - Math.PI / 2; return `${50 + 46 * Math.cos(a)} ${50 + 46 * Math.sin(a)}`; };
  return (
    <svg class="gdr-orologio" viewBox="0 0 100 100" role="img" aria-label={`${passi} passi su ${totali}`}>
      {totali === 1 ? <circle cx="50" cy="50" r="46" class={passi ? "pieno" : ""} />
        : Array.from({ length: totali }, (_, i) => <path key={i} class={i < passi ? "pieno" : ""} d={`M50 50 L${p(i)} A46 46 0 0 1 ${p(i + 1)} Z`} />)}
    </svg>
  );
}
export function Minaccia({ p, m }: { p: Nucleo; m: Nota & { passi: number; totali: number } }) {
  const compiuta = m.passi >= m.totali, cosa = testo(compiuta ? m.fm.conseguenza : m.fm.mossa);
  return (
    <div class="gdr-minaccia"><Orologio passi={m.passi} totali={m.totali} />
      <div><LinkNota p={p} nota={m} />{cosa && <p><b>{compiuta ? "Si compie:" : "Prossima mossa:"}</b> {cosa}</p>}
        <div class="gdr-riga"><button disabled={compiuta} onClick={() => void p.cambiaFm(m.file, (fm) => { fm.passi = m.passi + 1; })}>Avanza</button>
          <button disabled={!m.passi} onClick={() => void p.cambiaFm(m.file, (fm) => { fm.passi = m.passi - 1; })}>Indietro</button></div></div></div>
  );
}
