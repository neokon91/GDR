/** @file Anteprima dei documenti di gioco. */
import { useEffect, useRef, useState } from "preact/hooks";
import { aspetto, FOGLI, STILE_FOGLIO, type Aspetto } from "../cuore/foglio";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, useMondo } from "./comuni";

const NOMI: Record<Aspetto, string> = {
  lettera: "Lettera",
  bando: "Bando",
  taglia: "Avviso di taglia",
  diario: "Diario",
  libro: "Libro",
};

/** Il foglio com'è: i giocatori vedranno questo, e niente altro. */
export function Foglio({ p, html }: { p: Nucleo; html: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (el.current) p.documenti.caratteri(el.current.ownerDocument);
  }, []);
  return (
    <>
      <style>{STILE_FOGLIO}</style>
      <div class="gdr-foglio" ref={el} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

/** Nella scheda di un documento: l'anteprima, e che cosa se ne fa. */
export function Documento({ p, nota }: { p: Nucleo; nota: Nota }) {
  const giro = useMondo(p),
    [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void p.documenti.foglio(nota).then((x) => vivo && setHtml(x));
    return () => void (vivo = false);
  }, [giro, nota]);
  if (html === null) return null;
  if (!html)
    return (
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={() => void p.sito.scriviSezione(nota.file)}>
          <Icona nome="scroll-text" /> Aggiungi il testo del documento
        </button>
        <small class="gdr-piano">I giocatori leggono solo il testo della sezione «Per i giocatori».</small>
      </div>
    );
  const mostrato = p.platea.mostrata(nota, "documento");
  return (
    <section class="gdr-documento">
      <div class="gdr-testa">
        <select
          class="dropdown"
          aria-label="Formato del documento"
          value={aspetto(testo(nota.fm.foglio))}
          onChange={(e) => {
            const v = e.currentTarget.value;
            void p.note.cambiaFm(nota.file, (fm) => void (fm.foglio = v));
          }}
        >
          {FOGLI.map((x) => (
            <option key={x} value={x}>
              {NOMI[x]}
            </option>
          ))}
        </select>
        <div class="gdr-riga">
          <button
            class="gdr-piccolo"
            aria-pressed={mostrato}
            onClick={() => void (mostrato ? p.platea.togli() : p.platea.mostra(nota, "documento"))}
          >
            <Icona nome={mostrato ? "monitor-off" : "monitor"} />{" "}
            {mostrato ? "Rimuovi dallo schermo" : "Mostra ai giocatori"}
          </button>
          <button
            class="gdr-piccolo"
            title="Il documento come immagine, per la chat del gruppo"
            onClick={() => void p.invia.documento(nota)}
          >
            <Icona nome={p.invia.condivide ? "share-2" : "copy"} />{" "}
            {p.invia.condivide ? "Condividi" : "Copia come immagine"}
          </button>
          <button class="gdr-piccolo" onClick={() => void p.documenti.stampa(nota)}>
            <Icona nome="printer" /> Stampa
          </button>
        </div>
      </div>
      <Foglio p={p} html={html} />
    </section>
  );
}
