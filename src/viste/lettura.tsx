import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type Nucleo from "../main";
import { cheCose, diBase, leggibile, riguarda, type Campo, type Tipo } from "../cuore/modello";
import { lista, testo, type Dati } from "../cuore/valori";
import { ScegliAzione, type Azione } from "../finestre/scegli";
import type { Nota } from "../servizi/indice";
import { sottoCampo } from "./campi";
import { CampoNota } from "./campo";
import { ConLink, Icona, LinkNota } from "./comuni";

const CARTE = 4;
export const scritto = (c: Campo, fm: Dati): boolean =>
  c.tipo === "si_no" ? fm[c.chiave] === true : leggibile(c, fm[c.chiave]) !== "";

type Props = {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  img: string | null;
  altro: Azione[];
  /** Il bottone che passa a «Compila». */
  comando: ComponentChildren;
  /** L'orologio e la mappa: stanno fra le carte e l'elenco. */
  children: ComponentChildren;
};

/**
 * Una nota da leggere: solo quello che c'è scritto, nella forma del suo tipo (`scheda` nel modello). Un tocco su un
 * valore lo modifica lì dov'è; quello che manca è una riga di nomi, non un modulo da riempire.
 */
export function Lettura({ p, nota, tipo, img, altro, comando, children }: Props) {
  const [scrive, setScrive] = useState("");
  // Quello che si è appena scritto si vede subito, senza aspettare che Obsidian rilegga la nota.
  const [appena, setAppena] = useState<Dati>({});
  useEffect(() => setAppena({}), [nota.fm]);
  const fm = { ...nota.fm, ...appena },
    { scheda } = tipo,
    che = cheCose(tipo.campi, fm),
    path = nota.file.path;

  const salva = (c: Campo, v: unknown) => {
    setAppena((x) => ({ ...x, [c.chiave]: v }));
    void p.note.scriviCampo(nota, c, v);
    if (c.tipo === "scelta" || c.tipo === "si_no") setScrive("");
  };
  /** Un sì si spunta e basta; il resto si apre. */
  const comincia = (c: Campo) => (c.tipo === "si_no" ? salva(c, fm[c.chiave] !== true) : setScrive(c.chiave));

  // Ogni campo compare una volta: chi lo prende per primo lo toglie agli altri.
  const presi = new Set(["genere"]);
  const visto = (c: Campo) => scritto(c, fm) || scrive === c.chiave;
  const prendi = (chiavi: string[], quanti = Infinity, vuoti = false) => {
    const out = chiavi
      .flatMap((k) => tipo.campi.find((c) => c.chiave === k) ?? [])
      .filter((c) => !presi.has(c.chiave) && (visto(c) || (vuoti && riguarda(c, che))))
      .slice(0, quanti);
    for (const c of out) presi.add(c.chiave);
    return out;
  };
  const carte = prendi(scheda.forte, CARTE, scheda.verso),
    [frase] = prendi(["in_breve"]),
    riga = prendi(scheda.riga),
    [citazione] = prendi([scheda.citazione]),
    resto = tipo.campi.filter((c) => !presi.has(c.chiave) && visto(c)),
    liberi = tipo.campi.filter((c) => !presi.has(c.chiave) && !visto(c) && riguarda(c, che)),
    mancano = liberi.filter((c) => diBase(c, che));
  const genere = tipo.campi.find((c) => c.chiave === "genere");
  const legami = p.indice.legami(nota);
  const inCima = scheda.legami.flatMap((k) => {
    const suoi = legami.filter((l) => l.altra && (l.inversa ? "-" : "") + l.relazione.id === k);
    return suoi[0] ? [{ etichetta: suoi[0].etichetta, suoi }] : [];
  });

  const pezzo = (c: Campo, classe = "") =>
    scrive === c.chiave ? (
      <Scrive key={c.chiave} campo={c} valore={fm[c.chiave]} salva={(v) => salva(c, v)} fine={() => setScrive("")} />
    ) : (
      <Valore key={c.chiave} etichetta={c.etichetta} classe={classe} modifica={() => comincia(c)}>
        {c.tipo === "lista" ? (
          <span class="gdr-riga">
            {lista(fm[c.chiave]).map((x, i) => (
              <span key={i} class="gdr-voce-breve">
                <ConLink p={p} testo={testo(x)} da={path} />
              </span>
            ))}
          </span>
        ) : c.tipo === "si_no" ? (
          "sì"
        ) : (
          <ConLink p={p} testo={leggibile(c, fm[c.chiave])} da={path} />
        )}
        {c.chiave === tipo.data && p.tempo.quanto(testo(fm[c.chiave])) && (
          <small> {p.tempo.quanto(testo(fm[c.chiave]))}</small>
        )}
      </Valore>
    );
  const elenco = (campi: Campo[]) => (
    <dl class="gdr-letti">
      {campi.map((c) => (
        <div key={c.chiave}>
          <dt>{c.etichetta}</dt>
          <dd>{pezzo(c)}</dd>
        </div>
      ))}
    </dl>
  );
  const pubblici = resto.filter((c) => !c.segreto),
    segreti = resto.filter((c) => c.segreto);
  const ritratto = scheda.immagine === "ritratto";
  return (
    <>
      <div class="gdr-testa">
        <span class="gdr-tipo-nota">
          <Icona nome={tipo.icona} /> {tipo.nome}
          {genere &&
            (scrive === "genere" ? (
              pezzo(genere)
            ) : (
              <button class="gdr-lieve gdr-genere" onClick={() => setScrive("genere")}>
                {testo(fm.genere) || "di che genere?"}
              </button>
            ))}
        </span>
        {comando}
      </div>
      <div class={`gdr-lettura gdr-con-${scheda.immagine} ${img || ritratto ? "gdr-figura" : ""}`}>
        {img ? (
          <img src={img} alt={nota.nome} />
        ) : (
          ritratto && (
            <button
              class="gdr-senza-ritratto"
              aria-label="Scegli un'immagine"
              onClick={() => p.note.scegliImmagine(nota.file)}
            >
              <Icona nome={tipo.icona} />
            </button>
          )
        )}
        <div class="gdr-presenta">
          {frase && <div class="gdr-frase">{pezzo(frase)}</div>}
          {riga.length > 0 && (
            <div class="gdr-riga gdr-breve">
              {riga.map((c) => (
                <span key={c.chiave} title={c.etichetta}>
                  {c.tipo === "si_no" ? (
                    c.etichetta
                  ) : (
                    <>
                      {/* «34» da solo non dice niente. */}
                      {/^[\d~.,\s]+$/.test(leggibile(c, fm[c.chiave])) && <small>{c.etichetta}</small>}
                      {pezzo(c)}
                    </>
                  )}
                </span>
              ))}
            </div>
          )}
          {inCima.length > 0 && (
            <div class="gdr-riga gdr-in-cima">
              {inCima.map(({ etichetta, suoi }) => (
                <span key={etichetta}>
                  <small>{etichetta}</small>{" "}
                  {suoi.slice(0, CARTE).map((l, i) => (
                    <span key={l.altra!.file.path}>
                      {i > 0 && ", "}
                      <LinkNota p={p} nota={l.altra!} da={path} />
                    </span>
                  ))}
                  {suoi.length > CARTE && <small> e altri {suoi.length - CARTE}</small>}
                </span>
              ))}
            </div>
          )}
          {citazione && (
            <blockquote class="gdr-citazione" title={citazione.etichetta}>
              {pezzo(citazione)}
            </blockquote>
          )}
        </div>
        {carte.length > 0 && (
          <div class={`gdr-carte ${scheda.verso ? "gdr-verso" : ""}`}>
            {carte.map((c) => (
              <section key={c.chiave} class={visto(c) ? "" : "gdr-vuota"}>
                <h3>
                  {c.etichetta} {c.segreto && <Segreto />}
                </h3>
                {visto(c) ? (
                  pezzo(c)
                ) : (
                  <button
                    class="gdr-lieve"
                    title={c.aiuto}
                    aria-label={`Scrivi: ${c.etichetta}`}
                    onClick={() => comincia(c)}
                  >
                    <Icona nome="plus" /> da scrivere
                  </button>
                )}
              </section>
            ))}
          </div>
        )}
        {children}
        {pubblici.length > 0 && elenco(pubblici)}
        {segreti.length > 0 && (
          <section class="gdr-per-te">
            <h3>
              <Icona nome="eye-off" /> Solo per te
            </h3>
            {elenco(segreti)}
          </section>
        )}
        <div class="gdr-riga gdr-mancano">
          {mancano.map((c) => (
            <button key={c.chiave} class="gdr-lieve gdr-piccolo" title={c.aiuto} onClick={() => comincia(c)}>
              <Icona nome="plus" /> {c.etichetta}
            </button>
          ))}
          <button
            class="gdr-lieve gdr-piccolo"
            onClick={() =>
              new ScegliAzione(p.app, [
                ...liberi.map((c) => ({ titolo: c.etichetta, sotto: sottoCampo(c), fai: () => comincia(c) })),
                ...altro,
              ]).open()
            }
          >
            <Icona nome="plus" /> Altro…
          </button>
        </div>
      </div>
    </>
  );
}

const Segreto = () => (
  <span class="gdr-segreto" title="Solo per te: non va nel sito dei giocatori">
    <Icona nome="eye-off" />
  </span>
);

/** Un valore da leggere. Si tocca per modificarlo; da tastiera c'è la matita. */
function Valore(props: { etichetta: string; classe: string; modifica: () => void; children: ComponentChildren }) {
  return (
    <div
      class={`gdr-valore ${props.classe}`}
      onClick={(e) => {
        // Chi apre un link o sta copiando una frase non vuole modificarla.
        if ((e.target as HTMLElement).closest("a, button") || activeWindow.getSelection()?.toString()) return;
        props.modifica();
      }}
    >
      <span>{props.children}</span>
      <button class="gdr-x clickable-icon" aria-label={`Modifica ${props.etichetta}`} onClick={props.modifica}>
        <Icona nome="pencil" />
      </button>
    </div>
  );
}

/** Lo stesso valore, aperto: il cursore è già lì, e uscendo si torna a leggere. */
function Scrive(props: { campo: Campo; valore: unknown; salva: (v: unknown) => void; fine: () => void }) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = r.current?.querySelector<HTMLTextAreaElement>("textarea, input, select");
    el?.focus();
    if (el?.tagName === "TEXTAREA") el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return (
    <div ref={r} class="gdr-scrive" onFocusOut={props.fine}>
      <CampoNota campo={props.campo} valore={props.valore} scrivi={props.salva} />
    </div>
  );
}
