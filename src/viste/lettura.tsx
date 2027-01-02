/** @file Scheda in lettura, secondo la struttura del tipo (`scheda` nel modello). */
import type { ComponentChildren } from "preact";
import {
  aParte,
  chiaveLegame,
  inVista,
  perSezione,
  riguarda,
  type Campo,
  type Linguetta,
  type Tipo,
} from "../cuore/modello";
import { perNome, testo } from "../cuore/valori";
import { FinestraStemma } from "../finestre/stemma";
import type Nucleo from "../main";
import type { Legame, Nota } from "../servizi/indice";
import { Assi } from "./assi";
import { NonAncora } from "./campagna";
import { Icona, LinkNota, Segreto } from "./comuni";
import { classeELivello } from "./gruppo";
import {
  Collegate,
  ElencoCampi,
  UnCampo,
  useModifica,
  type Collegata,
  type Modifica,
  type Posizione,
} from "./lettura-campi";
import { Manca } from "./manca";
import { Tratti } from "./profilo";
import { Soprannomi } from "./soprannomi";
import { Domande } from "./voce";
import { useCopertina, Volto } from "./volto";

const CARTE = 4;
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
  dove?: Posizione;
};

/** Note collegate dalle relazioni indicate, raggruppate per etichetta. */
const collegate = (legami: Legame[], chiavi: string[], ancheFinite: boolean): Collegata[] =>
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

/** Assegna ogni campo a una sola parte della scheda: la prima che lo richiede. */
function disponi({ tipo, visto, che, risponde }: Modifica, inVoce: boolean) {
  const { scheda } = tipo;
  const presi = new Set(["genere"]);
  const prendi = (chiavi: string[], quanti = Infinity, vuoti = false) => {
    const out = chiavi
      .flatMap((k) => tipo.campi.find((c) => c.chiave === k) ?? [])
      .filter((c) => !presi.has(c.chiave) && (visto(c) || (vuoti && riguarda(c, che))))
      .slice(0, quanti);
    for (const c of out) presi.add(c.chiave);
    return out;
  };
  // Nelle voci la precedenza spetta all'essenziale, negli altri tipi ai riquadri.
  const carteSubito = inVoce ? [] : prendi(scheda.forte, CARTE, scheda.verso),
    [frase] = prendi(["in_breve"]),
    [citazione] = prendi([scheda.citazione]),
    riga = prendi(scheda.riga),
    risposte = inVoce ? prendi((tipo.voce?.domande ?? []).map((d) => d.campo)) : [],
    carte = inVoce ? prendi(scheda.forte, CARTE) : carteSubito,
    resto = tipo.campi.filter((c) => !aParte(c) && !presi.has(c.chiave) && visto(c));
  return { carte, frase, citazione, riga, risposte: risposte.filter((c) => !risponde(c)), resto };
}

type PropsTestata = {
  m: Modifica;
  img: string | null;
  comando: ComponentChildren;
  frase?: Campo;
  citazione?: Campo;
};
/** Tipo, immagine, descrizione breve e citazione. */
function Testata({ m, img, comando, frase, citazione }: PropsTestata) {
  const { p, nota, tipo, fm, scrive, comincia, risponde } = m,
    { scheda } = tipo,
    genere = tipo.campi.find((c) => c.chiave === "genere"),
    conStemma = scheda.immagine === "stemma",
    ritratto = scheda.immagine === "ritratto" || conStemma,
    componi = () => new FinestraStemma(p, nota).open();
  // La mappa a esagoni è già presente nella nota e non è ripetuta.
  const copertina = useCopertina(p, nota.tipo === "luogo" && (!fm.esagoni || fm.citta) ? nota : null);
  return (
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
                <UnCampo m={m} c={genere} />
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
            {...(conStemma && fm.stemma ? { class: "gdr-si-preme", title: "Cambia lo stemma", onClick: componi } : {})}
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
          {frase && !risponde(frase) && (
            <div class="gdr-frase">
              <UnCampo m={m} c={frase} />
            </div>
          )}
          {citazione && !risponde(citazione) && (
            <blockquote
              // Omesso se i campi sono già compilati.
              class={`gdr-citazione ${/^[«"“]/.test(testo(fm[citazione.chiave])) ? "" : "gdr-fra-virgolette"}`}
              title={citazione.etichetta}
            >
              <UnCampo m={m} c={citazione} />
            </blockquote>
          )}
        </div>
      </header>
    </>
  );
}

/** Valori brevi e relazioni in evidenza. */
function DatiInRiga({ m, riga, inCima }: { m: Modifica; riga: Campo[]; inCima: Collegata[] }) {
  const { p, path } = m;
  if (!riga.length && !inCima.length) return null;
  return (
    <dl class="gdr-dati">
      {riga.map((c) => (
        <div key={c.chiave}>
          <dt>
            {c.etichetta} {c.segreto && <Segreto />}
          </dt>
          <dd>
            <UnCampo m={m} c={c} />
          </dd>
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
  );
}

/** Contenuto di una linguetta. Le sezioni sono sempre visibili nello stesso ordine; quelle vuote mostrano il titolo. */
function InLinguetta({ m, parte, mappa }: { m: Modifica; parte: Linguetta; mappa: ComponentChildren }) {
  const { p, nota, tipo, fm, che, visto, comincia } = m,
    legami = p.indice.legami(nota);
  const temi = parte.sezioni.map((titolo) => {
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
      note: collegate(legami, sua.relazioni, true),
      relazioni: sua.relazioni,
    };
  });
  return (
    <div class="gdr-dedicata">
      {temi.map(({ titolo, scritti, levette, vuoti, note, relazioni }) => (
        <section key={titolo}>
          <h3>{titolo}</h3>
          {scritti.length + note.length > 0 && <ElencoCampi m={m} campi={scritti} note={note} />}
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
  );
}

/** Campi in riquadri. Con `inSequenza` restano visibili anche quelli vuoti. */
function Riquadri({ m, carte, inSequenza }: { m: Modifica; carte: Campo[]; inSequenza: boolean }) {
  const { visto, comincia } = m;
  if (!carte.length) return null;
  return (
    <div class={`gdr-carte ${inSequenza ? "gdr-verso" : ""}`}>
      {carte.map((c) => (
        <section key={c.chiave} class={visto(c) ? "" : "gdr-vuota"}>
          <h3>
            {c.etichetta} {c.segreto && <Segreto />}
          </h3>
          {visto(c) ? (
            <UnCampo m={m} c={c} />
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
  );
}

type PropsCorpo = { m: Modifica; sezioni: { titolo: string; campi: Campo[] }[]; aLato: Collegata[] };
/** Sezioni di campi e, a lato, le note collegate. */
function Corpo({ m, sezioni, aLato }: PropsCorpo) {
  const { p, path } = m,
    conTesto = sezioni.length > 0;
  if (!conTesto && !aLato.length) return null;
  return (
    <div class={`gdr-corpo ${conTesto && aLato.length ? "gdr-due" : ""}`}>
      {conTesto && (
        <div class="gdr-sezioni">
          {sezioni.map((x) => (
            <section key={x.titolo}>
              <h3>{x.titolo}</h3>
              <ElencoCampi m={m} campi={x.campi} />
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
  );
}

/** Un clic su un valore lo modifica sul posto; i campi mancanti sono elencati per nome. */
export function Lettura({ p, nota, tipo, img, comando, children, mappa, parte, barra, dove }: Props) {
  const m = useModifica({ p, nota, tipo, parte, dove }),
    { scheda } = tipo,
    inVoce = !!dove,
    { carte, frase, citazione, riga, risposte, resto } = disponi(m, inVoce),
    legami = p.indice.legami(nota);
  // Senza un testo le risposte sono mostrate in alto; altrimenti tra gli approfondimenti.
  const conRacconto = inVoce && p.indice.lettere(nota) > 0,
    lette = risposte.length > 0 && (
      <div class="gdr-risposte">
        <ElencoCampi m={m} campi={risposte} />
      </div>
    );
  const nominati = tipo.sezioni.flatMap((x) => x.campi),
    sezioni = perSezione(tipo, parte === undefined ? resto : resto.filter((c) => !nominati.includes(c.chiave))),
    aLato = collegate(
      legami,
      parte === undefined
        ? tipo.sezioni.flatMap((a) => a.relazioni).filter((k) => !scheda.legami.includes(k) && k !== "-in_gioco")
        : scheda.vista,
      true,
    );
  return (
    <>
      {dove !== "sotto" && (
        <>
          <Testata m={m} img={img} comando={comando} frase={frase} citazione={citazione} />
          <NonAncora p={p} nota={nota} />
          <DatiInRiga m={m} riga={riga} inCima={collegate(legami, scheda.legami, false)} />
          {!conRacconto && lette}
          {dove === "sopra" && m.abbozzo && (
            <Domande
              p={p}
              nota={nota}
              tipo={tipo}
              fm={m.fm}
              senzaTesto={!conRacconto}
              scrive={m.scrive}
              pezzo={(c) => <UnCampo m={m} c={c} />}
              comincia={m.comincia}
            />
          )}
        </>
      )}
      {barra}
      {dove === "sopra" ? null : parte ? (
        <InLinguetta m={m} parte={parte} mappa={mappa} />
      ) : (
        <>
          {dove === "sotto" && conRacconto && lette}
          <Riquadri m={m} carte={carte} inSequenza={scheda.verso && !inVoce} />
          {parte === undefined ? (
            <Assi p={p} nota={nota} tipo={tipo} tutti={false} />
          ) : (
            <Tratti p={p} tipo={tipo} fm={m.fm} />
          )}
          {children}
          <Corpo m={m} sezioni={sezioni} aLato={aLato} />
          {mappa}
        </>
      )}
    </>
  );
}
