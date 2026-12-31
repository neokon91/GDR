/** @file Scheda in modalità lettura, con modifica sul posto dei singoli valori. */
import { Platform } from "obsidian";
import { classeELivello } from "./gruppo";
import type { ComponentChildren } from "preact";
import { FinestraCompila } from "../finestre/compila";
import { FinestraStemma } from "../finestre/stemma";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type Nucleo from "../main";
import {
  eElenco,
  aParte,
  chiaveLegame,
  cheCose,
  diBase,
  leggibile,
  perSezione,
  inVista,
  riguarda,
  senzaLink,
  type Campo,
  type Linguetta,
  type Tipo,
} from "../cuore/modello";
import { lista, testo, type Dati, perNome } from "../cuore/valori";
import type { Legame, Nota } from "../servizi/indice";
import { Manca } from "./manca";
import { Assi } from "./assi";
import { Tratti } from "./profilo";
import { RigheDi } from "./rivelazioni";
import { NonAncora } from "./campagna";
import { daChiedere, Domande } from "./voce";
import { CampoNota } from "./campo";
import { Soprannomi } from "./soprannomi";
import { useCopertina, Volto } from "./volto";
import { Anni, ConLink, Icona, LinkNota, prontoDentro, Prova, Quando, Segreto } from "./comuni";

const CARTE = 4;
export const scritto = (c: Campo, fm: Dati): boolean =>
  c.tipo === "si_no" ? fm[c.chiave] === true : leggibile(c, fm[c.chiave]) !== "";

/**
 * Indica se un campo appartiene alla parte superiore di una voce, con dati e domande, invece che agli approfondimenti.
 */
export const inAlto = (p: Nucleo, nota: Nota, tipo: Tipo, c: Campo): boolean =>
  ["genere", "in_breve", tipo.scheda.citazione, ...tipo.scheda.riga].includes(c.chiave) ||
  (!p.indice.lettere(nota) && !!tipo.voce?.domande.some((d) => d.campo === c.chiave));

type Props = {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  img: string | null;
  /** Pulsante per la modalità di modifica. */
  comando: ComponentChildren;
  /** Orologio, tra i riquadri e le sezioni. */
  children: ComponentChildren;
  /** Mappa, dopo le sezioni. */
  mappa: ComponentChildren;
  /** Linguetta attiva: `null` per la Panoramica, assente se la scheda non ha linguette. */
  parte?: Linguetta | null;
  barra: ComponentChildren;
  /** Nelle voci l'essenziale precede il testo e il resto lo segue. */
  dove?: "sopra" | "sotto";
};

/**
 * Scheda in lettura, secondo la struttura del tipo (`scheda` nel modello). Un clic su un valore lo modifica sul posto;
 * i campi mancanti sono elencati per nome.
 */
export function Lettura({ p, nota, tipo, img, comando, children, mappa, parte, barra, dove }: Props) {
  const [scrive, setScrive] = useState("");
  // Aggiornamento immediato, prima della rilettura della nota.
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
  /** I campi sì/no cambiano con un clic; gli altri si aprono in modifica, su telefono e tablet in una finestra. */
  const comincia = (c: Campo) => {
    if (c.tipo === "si_no") salva(c, fm[c.chiave] !== true);
    else if (Platform.isMobile) new FinestraCompila(p, path, c.chiave).open();
    else setScrive(c.chiave);
  };

  // Campo scelto da «Aggiungi», aperto nella parte di scheda che lo contiene.
  useEffect(() => {
    const { chiede } = p.schermo,
      c = chiede?.path === path && tipo.campi.find((x) => x.chiave === chiede.chiave);
    if (!c || (dove && inAlto(p, nota, tipo, c) !== (dove === "sopra"))) return;
    p.schermo.chiede = null;
    comincia(c);
  });

  // Ogni campo compare una sola volta, nella prima posizione che lo richiede.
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
  // Nelle voci la precedenza spetta all'essenziale, negli altri tipi ai riquadri.
  const inVoce = !!dove,
    carteSubito = inVoce ? [] : prendi(scheda.forte, CARTE, scheda.verso),
    [frase] = prendi(["in_breve"]),
    [citazione] = prendi([scheda.citazione]),
    riga = prendi(scheda.riga),
    risposte = inVoce ? prendi((tipo.voce?.domande ?? []).map((d) => d.campo)) : [],
    carte = inVoce ? prendi(scheda.forte, CARTE) : carteSubito,
    resto = tipo.campi.filter((c) => !aParte(c) && !presi.has(c.chiave) && visto(c));
  const genere = tipo.campi.find((c) => c.chiave === "genere");
  const legami = p.indice.legami(nota);
  /** Note collegate dalle relazioni indicate, raggruppate per tipo. */
  const collegate = (chiavi: string[], ancheFinite: boolean) =>
    chiavi.flatMap((k) => {
      const suoi = legami.filter(
        (l) => l.altra && chiaveLegame(l.relazione, l.inversa) === k && (ancheFinite || !l.finito),
      );
      return [...new Set(suoi.map((l) => l.etichetta))].map((etichetta) => ({
        etichetta,
        suoi: suoi
          .filter((l) => l.etichetta === etichetta)
          .sort((a, b) => Number(a.finito) - Number(b.finito) || perNome(a.altra!, b.altra!)),
      }));
    });
  const inCima = collegate(scheda.legami, false),
    aLato = collegate(
      parte === undefined
        ? tipo.sezioni.flatMap((a) => a.relazioni).filter((k) => !scheda.legami.includes(k) && k !== "-in_gioco")
        : scheda.vista,
      true,
    );

  const abbozzo = inVoce && p.indice.stadio(nota) === "abbozzo";
  /** Un campo aperto sotto la relativa domanda non è aperto altrove, per evitare conflitti di focus. */
  const risponde = (c: Campo) =>
    abbozzo && scrive === c.chiave && !!tipo.voce?.domande.some((d) => d.campo === c.chiave);
  /** Tab passa al campo successivo, compresi quelli di base vuoti. */
  const passa = (c: Campo, verso: 1 | -1) => {
    // Tra le domande Tab passa a quella adiacente.
    if (risponde(c)) {
      const chi = tipo.voce!.domande.map((d) => d.campo);
      const libere = [...daChiedere(tipo, fm).map((d) => d.campo), c.chiave].sort(
        (a, b) => chi.indexOf(a) - chi.indexOf(b),
      );
      const fila = [...new Set(libere)];
      return setScrive(fila[fila.indexOf(c.chiave) + verso] ?? "");
    }
    const fila = [
      ...tipo.campi.filter((x) => x.chiave === "in_breve"),
      ...perSezione(tipo, tipo.campi).flatMap((x) => (!parte || parte.sezioni.includes(x.titolo) ? x.campi : [])),
    ].filter(
      (x) =>
        x === c ||
        (x.chiave !== "genere" &&
          x.tipo !== "si_no" &&
          x.tipo !== "righe" &&
          riguarda(x, che) &&
          (visto(x) || diBase(x, che) || (!!parte && x.chiave !== "in_breve"))),
    );
    const altro = fila.filter((x, i, a) => a.indexOf(x) === i);
    setScrive(altro[altro.indexOf(c) + verso]?.chiave ?? "");
  };
  const pezzo = (c: Campo, classe = "") =>
    c.tipo === "righe" ? (
      <div key={c.chiave} ref={scrive === c.chiave ? prontoDentro : null}>
        <RigheDi p={p} nota={nota} campo={c} />
      </div>
    ) : scrive === c.chiave ? (
      <Scrive
        key={c.chiave}
        p={p}
        campo={c}
        valore={fm[c.chiave]}
        salva={(v) => salva(c, v)}
        fine={() => setScrive((x) => (x === c.chiave ? "" : x))}
        passa={(verso) => passa(c, verso)}
      />
    ) : (
      <Valore key={c.chiave} etichetta={c.etichetta} classe={classe} modifica={() => comincia(c)}>
        {eElenco(c) ? (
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
        {c.chiave === "stato" && testo(fm.stato_dal) && <small> dal {testo(fm.stato_dal)}</small>}
        {c.chiave === tipo.data ? (
          <>
            {" "}
            <Quando p={p} data={testo(fm[c.chiave])} />
          </>
        ) : (
          <>
            {" "}
            <Anni p={p} nota={nota} campo={c.chiave} />
          </>
        )}
      </Valore>
    );
  // Un clic sull'etichetta del campo in modifica non lo chiude.
  const elenco = (campi: Campo[], note: { etichetta: string; suoi: Legame[] }[] = []) => (
    <dl class="gdr-letti">
      {campi.map((c) => (
        <div key={c.chiave} class={c.segreto ? "gdr-riservato" : ""}>
          <dt onMouseDown={(e) => scrive === c.chiave && e.preventDefault()}>
            {c.etichetta} {c.segreto && <Segreto />}
            {c.chiave === "sapere" && <Prova p={p} nota={nota} />}
          </dt>
          <dd>{pezzo(c)}</dd>
        </div>
      ))}
      {/* Le note collegate usano la stessa griglia dei campi. */}
      {note.map(({ etichetta, suoi }) => (
        <div key={`nota ${etichetta}`}>
          <dt>{etichetta}</dt>
          <dd class="gdr-collegate">
            <Collegate p={p} da={path} titolo="" legami={suoi} />
          </dd>
        </div>
      ))}
    </dl>
  );
  const nominati = tipo.sezioni.flatMap((x) => x.campi);
  const sezioni = perSezione(tipo, parte === undefined ? resto : resto.filter((c) => !nominati.includes(c.chiave)));
  // Senza un testo le risposte sono mostrate in alto; altrimenti tra gli approfondimenti.
  const conRacconto = inVoce && p.indice.lettere(nota) > 0;
  const lette = risposte.filter((c) => !risponde(c));
  const risposteLette = lette.length > 0 && <div class="gdr-risposte">{elenco(lette)}</div>;
  const conStemma = scheda.immagine === "stemma",
    ritratto = scheda.immagine === "ritratto" || conStemma,
    componi = () => new FinestraStemma(p, nota).open();
  // La mappa a esagoni è già presente nella nota e non è ripetuta.
  const copertina = useCopertina(
    p,
    dove !== "sotto" && nota.tipo === "luogo" && (!fm.esagoni || fm.citta) ? nota : null,
  );
  const conTesto = sezioni.length > 0;
  /** Sezioni della linguetta attiva; quelle vuote sono ridotte al titolo. */
  const temi = (parte?.sezioni ?? []).map((titolo) => {
    const sua = tipo.sezioni.find((x) => x.titolo === titolo)!,
      suoi = sua.campi.flatMap((k) => tipo.campi.find((c) => c.chiave === k) ?? []),
      vuoti = suoi.filter((c) => c.tipo !== "si_no" && !visto(c) && riguarda(c, che)),
      consueti = inVista(vuoti, che, p.indice.usati(tipo.id));
    return {
      titolo,
      scritti: suoi.filter((c) => c.tipo !== "si_no" && visto(c)),
      // I campi sì/no sono sempre visibili.
      levette: suoi.filter((c) => c.tipo === "si_no" && (visto(c) || riguarda(c, che))),
      // Priorità ai campi usati abitualmente.
      vuoti: [...consueti, ...vuoti.filter((c) => !consueti.includes(c))],
      note: collegate(sua.relazioni, true),
      relazioni: sua.relazioni,
    };
  });
  return (
    <>
      {dove !== "sotto" && (
        <>
          {copertina && !ritratto && !img && (
            <div class="gdr-copertina" style={{ backgroundImage: `url("${copertina}")` }} aria-hidden="true" />
          )}
          <header class={`gdr-testata gdr-con-${scheda.immagine} ${img || ritratto ? "gdr-figura" : ""}`}>
            <div class="gdr-testa">
              <span class="gdr-tipo-nota">
                <Icona nome={tipo.icona} /> {tipo.nome}
                {genere &&
                  (scrive === "genere" ? (
                    pezzo(genere)
                  ) : (
                    <button class="gdr-lieve gdr-genere" onClick={() => comincia(genere)}>
                      {testo(fm.genere) || "scegli il tipo"}
                    </button>
                  ))}
                {fm.genere === "giocante" && <span>{classeELivello(p.qui.numeri(nota))}</span>}
                {fm.compagno === true && <span>con il gruppo</span>}
              </span>
              {comando}
            </div>
            {img ? (
              <img
                src={img}
                alt={nota.nome}
                {...(conStemma && fm.stemma
                  ? { class: "gdr-si-preme", title: "Cambia lo stemma", onClick: componi }
                  : {})}
              />
            ) : (
              ritratto && (
                <button
                  class="gdr-senza-ritratto"
                  aria-label={conStemma ? "Disegna lo stemma" : "Scegli un'immagine"}
                  onClick={() => (conStemma ? componi() : p.note.scegliImmagine(nota.file))}
                >
                  {conStemma ? <Icona nome={tipo.icona} /> : <Volto p={p} nota={nota} />}
                </button>
              )
            )}
            <div class="gdr-presenta">
              <Soprannomi p={p} nota={nota} />
              {frase && !risponde(frase) && <div class="gdr-frase">{pezzo(frase)}</div>}
              {citazione && !risponde(citazione) && (
                <blockquote
                  // Omesso se i campi sono già compilati.
                  class={`gdr-citazione ${/^[«"“]/.test(testo(fm[citazione.chiave])) ? "" : "gdr-fra-virgolette"}`}
                  title={citazione.etichetta}
                >
                  {pezzo(citazione)}
                </blockquote>
              )}
            </div>
          </header>
          <NonAncora p={p} nota={nota} />
          {riga.length + inCima.length > 0 && (
            <dl class="gdr-dati">
              {riga.map((c) => (
                <div key={c.chiave}>
                  <dt>
                    {c.etichetta} {c.segreto && <Segreto />}
                  </dt>
                  <dd>{pezzo(c)}</dd>
                </div>
              ))}
              {inCima.map(({ etichetta, suoi }) => (
                <div key={etichetta}>
                  <dt>{etichetta}</dt>
                  <dd>
                    {suoi.slice(0, CARTE).map((l, i) => (
                      <span key={l.altra!.file.path}>
                        {i > 0 && ", "}
                        <LinkNota p={p} nota={l.altra!} da={path} />
                      </span>
                    ))}
                    {suoi.length > CARTE && <small> +{suoi.length - CARTE}</small>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {!conRacconto && risposteLette}
          {dove === "sopra" && abbozzo && (
            <Domande
              p={p}
              nota={nota}
              tipo={tipo}
              fm={fm}
              senzaTesto={!conRacconto}
              scrive={scrive}
              pezzo={(c) => pezzo(c)}
              comincia={comincia}
            />
          )}
        </>
      )}
      {barra}
      {dove === "sopra" ? null : parte ? (
        <div class="gdr-dedicata">
          {/* Le sezioni sono sempre visibili nello stesso ordine. */}
          {temi.map(({ titolo, scritti, levette, vuoti, note, relazioni }) => (
            <section key={titolo}>
              <h3>{titolo}</h3>
              {scritti.length + note.length > 0 && elenco(scritti, note)}
              {levette.length > 0 && (
                <div class="gdr-riga gdr-levette">
                  {levette.map((c) => (
                    <label key={c.chiave} title={c.aiuto}>
                      <input
                        type="checkbox"
                        class="gdr-levetta"
                        checked={fm[c.chiave] === true}
                        onChange={() => comincia(c)}
                      />{" "}
                      {c.etichetta} {c.segreto && <Segreto />}
                    </label>
                  ))}
                </div>
              )}
              <Manca p={p} nota={nota} tipo={tipo} campi={vuoti} relazioni={relazioni} comincia={comincia} />
            </section>
          ))}
          {parte.pezzi.includes("assi") && <Assi p={p} nota={nota} tipo={tipo} tutti />}
          {mappa}
        </div>
      ) : (
        <>
          {dove === "sotto" && conRacconto && risposteLette}
          {carte.length > 0 && (
            <div class={`gdr-carte ${scheda.verso && !inVoce ? "gdr-verso" : ""}`}>
              {carte.map((c) => (
                <section key={c.chiave} class={visto(c) ? "" : "gdr-vuota"}>
                  <h3>
                    {c.etichetta} {c.segreto && <Segreto />}
                  </h3>
                  {visto(c) ? (
                    pezzo(c)
                  ) : (
                    <button
                      class="gdr-lieve gdr-vuoto"
                      title={c.aiuto}
                      aria-label={`Scrivi: ${c.etichetta}`}
                      onClick={() => comincia(c)}
                    >
                      da scrivere
                    </button>
                  )}
                </section>
              ))}
            </div>
          )}
          {parte === undefined ? (
            <Assi p={p} nota={nota} tipo={tipo} tutti={false} />
          ) : (
            <Tratti p={p} tipo={tipo} fm={fm} />
          )}
          {children}
          {(conTesto || aLato.length > 0) && (
            <div class={`gdr-corpo ${conTesto && aLato.length ? "gdr-due" : ""}`}>
              {conTesto && (
                <div class="gdr-sezioni">
                  {sezioni.map((x) => (
                    <section key={x.titolo}>
                      <h3>{x.titolo}</h3>
                      {elenco(x.campi)}
                    </section>
                  ))}
                </div>
              )}
              {aLato.length > 0 && (
                <aside class="gdr-collegate">
                  {aLato.map(({ etichetta, suoi }) => (
                    <Collegate key={etichetta} p={p} da={path} titolo={etichetta} legami={suoi} />
                  ))}
                </aside>
              )}
            </div>
          )}
          {mappa}
        </>
      )}
    </>
  );
}

const IN_ELENCO = 6;
/** Note contenute: abitanti di un luogo, membri di una fazione, con il dato più rilevante. */
function Collegate({ p, da, titolo, legami }: { p: Nucleo; da: string; titolo: string; legami: Legame[] }) {
  const [tutte, setTutte] = useState(false);
  const visti = tutte ? legami : legami.slice(0, IN_ELENCO);
  return (
    <section>
      {titolo && (
        <h3>
          {titolo} {legami.length > 1 && <small>{legami.length}</small>}
        </h3>
      )}
      <ul>
        {visti.map((l) => {
          const { fm } = l.altra!;
          const presenta = l.motivo || testo(fm.ruolo) || testo(fm.in_breve) || testo(fm.genere);
          return (
            <li key={l.altra!.file.path} class={l.finito ? "gdr-finito" : ""}>
              <LinkNota p={p} nota={l.altra!} da={da} />
              {presenta && <small>{senzaLink(presenta)}</small>}
            </li>
          );
        })}
      </ul>
      {legami.length > visti.length && (
        <button class="gdr-lieve gdr-piccolo" onClick={() => setTutte(true)}>
          Mostra tutti
        </button>
      )}
    </section>
  );
}

/** Valore in lettura, modificabile con un clic o, da tastiera, con il relativo pulsante. */
function Valore(props: { etichetta: string; classe: string; modifica: () => void; children: ComponentChildren }) {
  return (
    <div
      class={`gdr-valore ${props.classe}`}
      onClick={(e) => {
        // Esclude i clic sui collegamenti e la selezione di testo.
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

/** Valore in modifica, con il cursore attivo; alla perdita del focus torna in lettura. */
function Scrive(props: {
  p: Nucleo;
  campo: Campo;
  valore: unknown;
  salva: (v: unknown) => void;
  fine: () => void;
  passa: (verso: 1 | -1) => void;
}) {
  const r = useRef<HTMLDivElement>(null);
  // Esecuzione sincrona, precedente a qualsiasi input da tastiera.
  useLayoutEffect(() => {
    const el = r.current?.querySelector<HTMLTextAreaElement>(
      // Per le scelte il campo di testo non riceve il focus, che aprirebbe la tastiera sui dispositivi mobili.
      props.campo.tipo === "scelte" ? "button" : "textarea, input, select, [tabindex='0']",
    );
    el?.focus();
    if (el?.tagName === "TEXTAREA") el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  // La chiusura durante la pressione sposterebbe gli elementi sottostanti, con perdita del clic.
  const giu = useRef(false),
    piu = props.campo.tipo === "scelte";
  // Usa l'evento `click`, per non chiudere le opzioni durante lo scorrimento.
  useEffect(() => {
    if (!piu) return;
    const doc = r.current?.doc ?? activeDocument;
    const fuori = (e: MouseEvent) => {
      if (!r.current?.contains(e.target as Node)) window.setTimeout(props.fine);
    };
    doc.addEventListener("click", fuori, true);
    return () => doc.removeEventListener("click", fuori, true);
  }, []);
  useEffect(() => {
    const doc = r.current?.doc ?? activeDocument;
    const segna = () => void (giu.current = true);
    const alza = () => void (giu.current = false);
    doc.addEventListener("pointerdown", segna, true);
    doc.addEventListener("pointerup", alza);
    return () => {
      doc.removeEventListener("pointerdown", segna, true);
      doc.removeEventListener("pointerup", alza);
    };
  }, []);
  const esci = () => {
    if (!giu.current) return props.fine();
    const doc = r.current?.doc ?? activeDocument;
    const dopo = () => {
      doc.removeEventListener("pointerup", dopo, true);
      doc.removeEventListener("pointercancel", dopo, true);
      window.setTimeout(props.fine);
    };
    doc.addEventListener("pointerup", dopo, true);
    doc.addEventListener("pointercancel", dopo, true);
  };
  return (
    <div
      ref={r}
      class="gdr-scrive"
      onFocusOut={(e) => {
        // Il passaggio al campo «Altro» mantiene la modifica aperta; una scelta multipla si chiude con un clic esterno.
        if (piu || r.current?.contains(e.relatedTarget as Node | null)) return;
        esci();
      }}
      onKeyDown={(e) => {
        if (piu && e.key === "Escape") return props.fine();
        if (e.key !== "Tab" || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        // Il campo corrente è salvato prima di aprire il successivo.
        (e.target as HTMLElement).blur();
        props.passa(e.shiftKey ? -1 : 1);
      }}
    >
      <CampoNota p={props.p} campo={props.campo} valore={props.valore} scrivi={props.salva} />
      {piu && (
        <button class="gdr-lieve gdr-piccolo" onClick={props.fine}>
          <Icona nome="check" /> Fatto
        </button>
      )}
    </div>
  );
}
