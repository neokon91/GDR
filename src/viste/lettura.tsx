import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type Nucleo from "../main";
import { cheCose, diBase, leggibile, riguarda, senzaLink, type Campo, type Tipo } from "../cuore/modello";
import { lista, testo, type Dati } from "../cuore/valori";
import { ScegliAzione, type Azione } from "../finestre/scegli";
import type { Legame, Nota } from "../servizi/indice";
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
  /** L'orologio: sta fra le carte e le sezioni. */
  children: ComponentChildren;
  /** La mappa, dopo le sezioni. */
  mappa: ComponentChildren;
};

/**
 * Una nota da leggere: solo quello che c'è scritto, nella forma del suo tipo (`scheda` nel modello). Un tocco su un
 * valore lo modifica lì dov'è; quello che manca è una riga di nomi, non un modulo da riempire.
 */
export function Lettura({ p, nota, tipo, img, altro, comando, children, mappa }: Props) {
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
  /** Le note collegate con queste relazioni, un gruppo per nome: «Contiene» si divide in luoghi, persone, oggetti. */
  const collegate = (chiavi: string[], ancheFinite: boolean) =>
    chiavi.flatMap((k) => {
      const suoi = legami.filter((l) => l.altra && verso(l) === k && (ancheFinite || !l.finito));
      return [...new Set(suoi.map((l) => l.etichetta))].map((etichetta) => ({
        etichetta,
        suoi: suoi
          .filter((l) => l.etichetta === etichetta)
          .sort((a, b) => Number(a.finito) - Number(b.finito) || a.altra!.nome.localeCompare(b.altra!.nome)),
      }));
    });
  const inCima = collegate(scheda.legami, false),
    aLato = collegate(scheda.elenchi, true);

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
  const segreti = resto.filter((c) => c.segreto),
    pubblici = resto.filter((c) => !c.segreto),
    nominati = scheda.parti.flatMap((x) => x.campi);
  const sezioni = [
    ...scheda.parti,
    { titolo: "Altri dettagli", campi: pubblici.map((c) => c.chiave).filter((k) => !nominati.includes(k)) },
  ]
    .map((x) => ({ ...x, campi: x.campi.flatMap((k) => pubblici.find((c) => c.chiave === k) ?? []) }))
    .filter((x) => x.campi.length);
  const ritratto = scheda.immagine === "ritratto";
  const conTesto = sezioni.length + segreti.length > 0;
  return (
    <>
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
          </span>
          {comando}
        </div>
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
          {citazione && (
            <blockquote class="gdr-citazione" title={citazione.etichetta}>
              {pezzo(citazione)}
            </blockquote>
          )}
        </div>
      </header>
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
                  aria-label={`Compila: ${c.etichetta}`}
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
              {segreti.length > 0 && (
                <section class="gdr-per-te">
                  <h3>
                    <Icona nome="lock" /> Riservato al master
                  </h3>
                  {elenco(segreti)}
                </section>
              )}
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
          <Icona nome="plus" /> Aggiungi campo
        </button>
      </div>
    </>
  );
}

/** Come `scheda` nomina una relazione: col `-` se la scrive l'altra nota. Una reciproca è la stessa dai due lati. */
const verso = ({ relazione: r, inversa }: Legame) => (inversa && r.etichetta !== r.inversa ? "-" : "") + r.id;
const IN_ELENCO = 6;
/** Le note che stanno in questa: un luogo coi suoi abitanti, una fazione coi suoi membri. Di ognuna, il dato che la presenta. */
function Collegate({ p, da, titolo, legami }: { p: Nucleo; da: string; titolo: string; legami: Legame[] }) {
  const [tutte, setTutte] = useState(false);
  const visti = tutte ? legami : legami.slice(0, IN_ELENCO);
  return (
    <section>
      <h3>
        {titolo} {legami.length > 1 && <small>{legami.length}</small>}
      </h3>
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

const Segreto = () => (
  <span class="gdr-segreto" title="Riservato al master: non va nel sito dei giocatori">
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
