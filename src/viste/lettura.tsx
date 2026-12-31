/** @file Scheda in modalità lettura, con modifica sul posto dei singoli valori. */
import { classeELivello } from "./gruppo";
import type { ComponentChildren } from "preact";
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

/** Se un campo si legge nella metà di sopra di una voce, coi dati e le domande, invece che fra gli approfondimenti. */
export const inAlto = (p: Nucleo, nota: Nota, tipo: Tipo, c: Campo): boolean =>
  ["genere", "in_breve", tipo.scheda.citazione, ...tipo.scheda.riga].includes(c.chiave) ||
  (!p.indice.lettere(nota) && !!tipo.voce?.domande.some((d) => d.campo === c.chiave));

type Props = {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  img: string | null;
  /** Il bottone che passa a «Modifica». */
  comando: ComponentChildren;
  /** L'orologio: sta fra le carte e le sezioni. */
  children: ComponentChildren;
  /** La mappa, dopo le sezioni. */
  mappa: ComponentChildren;
  /** La linguetta aperta: `null` la Panoramica, niente se questa scheda non ne ha. */
  parte?: Linguetta | null;
  barra: ComponentChildren;
  /** In una voce la scheda si divide: l'essenziale sopra il testo, il resto sotto. */
  dove?: "sopra" | "sotto";
};

/**
 * Una nota da leggere: solo quello che c'è scritto, nella forma del suo tipo (`scheda` nel modello). Un tocco su un
 * valore lo modifica lì dov'è; quello che manca è una riga di nomi, non un modulo da riempire.
 */
export function Lettura({ p, nota, tipo, img, comando, children, mappa, parte, barra, dove }: Props) {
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

  // Un campo scelto da «Aggiungi»: lo apre la metà della scheda in cui sta.
  useEffect(() => {
    const { chiede } = p.schermo,
      c = chiede?.path === path && tipo.campi.find((x) => x.chiave === chiede.chiave);
    if (!c || (dove && inAlto(p, nota, tipo, c) !== (dove === "sopra"))) return;
    p.schermo.chiede = null;
    comincia(c);
  });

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
  // In una voce comanda l'essenziale; altrove le carte, che scelgono per prime.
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
  /** Le note collegate con queste relazioni, un gruppo per nome: «Contiene» si divide in luoghi, persone, oggetti. */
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
  /** Si sta scrivendo sotto la sua domanda: altrove non si apre, o i due si ruberebbero il cursore. */
  const risponde = (c: Campo) =>
    abbozzo && scrive === c.chiave && !!tipo.voce?.domande.some((d) => d.campo === c.chiave);
  /** Tab porta al campo dopo, anche vuoto se è di base: si compila di seguito senza tornare al mouse. */
  const passa = (c: Campo, verso: 1 | -1) => {
    // Fra le domande si passa alla domanda accanto.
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
  // Premere il nome del campo che si sta scrivendo non lo chiude.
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
      {/* Le note collegate stanno nella stessa griglia: a sinistra il nome, a destra che cosa c'è. */}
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
  // Finché non c'è un testo, le risposte fanno le sue veci; quando c'è, scendono fra gli approfondimenti.
  const conRacconto = inVoce && p.indice.lettere(nota) > 0;
  const lette = risposte.filter((c) => !risponde(c));
  const risposteLette = lette.length > 0 && <div class="gdr-risposte">{elenco(lette)}</div>;
  const conStemma = scheda.immagine === "stemma",
    ritratto = scheda.immagine === "ritratto" || conStemma,
    componi = () => new FinestraStemma(p, nota).open();
  // La mappa a esagoni è già nella nota, intera: in cima sarebbe un doppione.
  const copertina = useCopertina(
    p,
    dove !== "sotto" && nota.tipo === "luogo" && (!fm.esagoni || fm.citta) ? nota : null,
  );
  const conTesto = sezioni.length > 0;
  /** I temi della linguetta aperta: quelli vuoti si riducono al loro nome. */
  const temi = (parte?.sezioni ?? []).map((titolo) => {
    const sua = tipo.sezioni.find((x) => x.titolo === titolo)!,
      suoi = sua.campi.flatMap((k) => tipo.campi.find((c) => c.chiave === k) ?? []),
      vuoti = suoi.filter((c) => c.tipo !== "si_no" && !visto(c) && riguarda(c, che)),
      consueti = inVista(vuoti, che, p.indice.usati(tipo.id));
    return {
      titolo,
      scritti: suoi.filter((c) => c.tipo !== "si_no" && visto(c)),
      // Un sì o no si vede sempre, acceso o spento.
      levette: suoi.filter((c) => c.tipo === "si_no" && (visto(c) || riguarda(c, che))),
      // Prima quelli che si usano di solito.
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
                    <button class="gdr-lieve gdr-genere" onClick={() => setScrive("genere")}>
                      {testo(fm.genere) || "scegli il tipo"}
                    </button>
                  ))}
                {fm.genere === "giocante" && <span>{classeELivello(p.qui.numeri(nota))}</span>}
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
                  // Chi le ha già scritte non ne vuole altre due.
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
          {/* Le sezioni ci sono sempre, nello stesso ordine: si sa dove sta una cosa anche prima di averla scritta. */}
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
/** Le note che stanno in questa: un luogo coi suoi abitanti, una fazione coi suoi membri. Di ognuna, il dato che la presenta. */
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
function Scrive(props: {
  p: Nucleo;
  campo: Campo;
  valore: unknown;
  salva: (v: unknown) => void;
  fine: () => void;
  passa: (verso: 1 | -1) => void;
}) {
  const r = useRef<HTMLDivElement>(null);
  // Subito, prima che si possa premere un tasto.
  useLayoutEffect(() => {
    const el = r.current?.querySelector<HTMLTextAreaElement>(
      // Fra le scelte si preme: aprire la tastiera del telefono le coprirebbe.
      props.campo.tipo === "scelte" ? "button" : "textarea, input, select, [tabindex='0']",
    );
    el?.focus();
    if (el?.tagName === "TEXTAREA") el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  // Chiudendosi, la casella accorcia la pagina: se succede mentre il dito è giù, il bottone sotto scappa e il clic si perde.
  const giu = useRef(false),
    piu = props.campo.tipo === "scelte";
  // Un clic e non la pressione: scorrere la pagina col dito non chiude le scelte.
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
        // Dal menu alla casella «Altro» si resta qui; una scelta multipla si chiude premendo altrove.
        if (piu || r.current?.contains(e.relatedTarget as Node | null)) return;
        esci();
      }}
      onKeyDown={(e) => {
        if (piu && e.key === "Escape") return props.fine();
        if (e.key !== "Tab" || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        // Prima si lascia il campo, che così si salva; poi si apre l'altro.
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
