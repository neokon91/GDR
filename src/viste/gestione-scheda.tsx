/** @file Gestione del mondo: scheda da compilare. */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { campiChiave, conTesto, LEGAMI, TESTO } from "../cuore/completezza";
import { testo } from "../cuore/valori";
import { daCompletare, FinestraCompleta } from "../finestre/genera";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Assi } from "./assi";
import { CampoNota } from "./campo";
import { BottoneAnnulla, Icona, LinkNota, Segreto } from "./comuni";
import { Citate, Nominate as NomiSenzaLink } from "./legami";
import { useLink } from "./link";
import { RigheDi } from "./rivelazioni";
import { AggiungiQui, Idee } from "./voce";
import { Volto } from "./volto";

/** Collegamenti mostrati nella scheda. */
const PRIMI = 12;

/** Avanzamento della compilazione. */
export const Barra = ({ quanto, nome }: { quanto: number; nome: string }) => (
  <span
    class={`gdr-avanzamento ${quanto === 100 ? "gdr-piena" : ""}`}
    role="img"
    aria-label={`${nome}: ${quanto}%`}
    title={`${quanto}%`}
  >
    <i style={{ width: `${quanto}%` }} />
  </span>
);

/** Campi della scheda in sequenza, con priorità a quelli vuoti. L'ordine resta stabile durante la compilazione. */
export function Compila(props: { p: Nucleo; nota: Nota; apri: (path: string) => void; prima?: Nota; poi?: Nota }) {
  const { p, nota, apri, prima, poi } = props;
  const { fm, file } = nota,
    tipo = p.config.tipo(nota.tipo)!,
    stato = p.gestione.di(nota),
    genere = tipo.campi.find((c) => c.chiave === "genere");
  const [idee, setIdee] = useState(""),
    cima = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (cima.current?.parentElement) cima.current.parentElement.scrollTop = 0;
  }, []);
  const fatta = (id: string) => stato.tappe.find((t) => t.id === id)?.fatta ?? true;
  // L'ordine è determinato all'apertura e al cambio di genere.
  const campi = useMemo(() => {
    const tutti = campiChiave(tipo, fm);
    return [...tutti.filter((c) => !fatta(c.chiave)), ...tutti.filter((c) => fatta(c.chiave))].map((c) => c.chiave);
  }, [file.path, testo(fm.genere), tipo]);
  const domanda = (k: string) => tipo.voce?.domande.find((d) => d.campo === k)?.domanda;
  const titolo = (id: string, nome: string) => (
    <h3 class={fatta(id) ? "gdr-tappa-fatta" : ""}>
      <Icona nome={fatta(id) ? "circle-check" : "circle"} /> {nome}
    </h3>
  );
  return (
    <div class="gdr-compila" ref={cima}>
      <div class="gdr-testa">
        <button class="gdr-lieve gdr-solo-stretto" onClick={() => apri("")}>
          <Icona nome="arrow-left" /> Elenco
        </button>
        <Volto p={p} nota={nota} />
        <h2>
          <LinkNota p={p} nota={nota} />
        </h2>
        <button class="gdr-lieve gdr-piccolo" onClick={() => void p.note.apri(file)}>
          <Icona nome="external-link" /> Apri la scheda
        </button>
        <BottoneAnnulla p={p} path={file.path} />
      </div>
      <div class="gdr-riga">
        <Barra quanto={stato.quanto} nome={nota.nome} />
        <small>{stato.quanto}%</small>
        <button class="gdr-piccolo" disabled={!prima} onClick={() => prima && apri(prima.file.path)}>
          <Icona nome="chevron-left" /> Precedente
        </button>
        <button class="gdr-piccolo" disabled={!poi} onClick={() => poi && apri(poi.file.path)}>
          Successiva <Icona nome="chevron-right" />
        </button>
        {daCompletare(p, nota, tipo).length > 0 && (
          <button class="gdr-piccolo" onClick={() => new FinestraCompleta(p, nota, tipo).open()}>
            <Icona nome="sparkles" /> Suggerimenti per tutti i campi
          </button>
        )}
      </div>
      {genere && (
        <section>
          {titolo("genere", genere.etichetta)}
          <CampoNota p={p} campo={genere} valore={fm.genere} scrivi={(v) => void p.note.scriviCampo(nota, genere, v)} />
        </section>
      )}
      {campi.map((k) => {
        const c = tipo.campi.find((c) => c.chiave === k);
        if (!c) return null;
        return (
          <section key={k}>
            {titolo(k, domanda(k) ?? c.etichetta)}
            <div class="gdr-valore-gestione">
              {c.tipo === "righe" ? (
                <RigheDi p={p} nota={nota} campo={c} />
              ) : (
                <CampoNota p={p} campo={c} valore={fm[k]} scrivi={(v) => void p.note.scriviCampo(nota, c, v)} />
              )}
              {c.segreto && <Segreto />}
              {p.carattere.ha(tipo.id, k) && (
                <button
                  class="gdr-x clickable-icon"
                  aria-expanded={idee === k}
                  aria-label={`Suggerimenti: ${c.etichetta}`}
                  onClick={() => setIdee(idee === k ? "" : k)}
                >
                  <Icona nome="lightbulb" />
                </button>
              )}
            </div>
            {idee === k && <Idee p={p} nota={nota} tipo={tipo} c={c} fatto={() => setIdee("")} />}
          </section>
        );
      })}
      {tipo.voce && (
        <section>
          {titolo(TESTO, "Testo della nota")}
          <Testo p={p} nota={nota} vuoto={!fatta(TESTO)} />
        </section>
      )}
      <section>
        {titolo(LEGAMI, "Collegamenti")}
        <div class="gdr-riga">
          {p.indice
            .legami(nota)
            .filter((l) => l.altra)
            .slice(0, PRIMI)
            .map((l, i) => (
              <span key={i}>
                <small class="gdr-piano">{l.etichetta}</small> <LinkNota p={p} nota={l.altra!} da={file.path} />
              </span>
            ))}
        </div>
        <Citate p={p} nota={nota} />
        <NomiSenzaLink p={p} nota={nota} />
        <AggiungiQui
          p={p}
          nota={nota}
          tipo={tipo}
          altro={[
            {
              icona: "link",
              titolo: "Collega a una nota",
              sotto: "Sceglierla, poi indicare la relazione",
              fai: () => p.legami.collega(nota),
              spicca: !tipo.aggiungi.length,
            },
          ]}
        />
      </section>
      <Assi p={p} nota={nota} tipo={tipo} tutti />
    </div>
  );
}

/** Modifica rapida dell'inizio del testo; per il resto è disponibile l'editor di Obsidian. */
function Testo({ p, nota, vuoto }: { p: Nucleo; nota: Nota; vuoto: boolean }) {
  const [t, setT] = useState(""),
    casella = useRef<HTMLTextAreaElement>(null);
  useLink(p, casella);
  const apri = (
    <button
      class="gdr-lieve gdr-piccolo"
      onClick={() => void p.note.apri(nota.file).then(() => p.note.cursoreNelTesto())}
    >
      <Icona nome="pen-line" /> {vuoto ? "Scrivi nella nota" : "Continua nella nota"}
    </button>
  );
  if (!vuoto) return apri;
  return (
    <>
      <textarea
        ref={casella}
        rows={3}
        aria-label="Testo della nota"
        placeholder="Le prime righe. Con [[ si cita un'altra nota"
        value={t}
        onInput={(e) => setT(e.currentTarget.value)}
      />
      <div class="gdr-riga">
        <button
          class="gdr-piccolo"
          disabled={!t.trim()}
          onClick={() => void p.note.cambiaTesto(nota.file.path, (x) => conTesto(x, t))}
        >
          Salva il testo
        </button>
        {apri}
      </div>
    </>
  );
}
