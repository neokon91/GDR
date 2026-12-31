/** @file Scheda in modalità «Modifica»: campi divisi per sezione, con quelli non compilati elencati per nome. */
import { Manca } from "./manca";
import type { ComponentChildren } from "preact";
import type Nucleo from "../main";
import {
  aElenco,
  aParte,
  cheCose,
  diBase,
  eElenco,
  inVista,
  leggibile,
  perSezione,
  riguarda,
  type Campo,
  type Linguetta,
  type Tipo,
} from "../cuore/modello";
import { testo } from "../cuore/valori";
import type { Nota } from "../servizi/indice";
import { Assi } from "./assi";
import { CampoNota } from "./campo";
import { RigheDi } from "./rivelazioni";
import { Anni, Icona, prontoDentro, Quando, Segreto } from "./comuni";

const VUOTO: Record<Campo["tipo"], unknown> = {
  testo: "",
  numero: null,
  si_no: false,
  scelta: null,
  scelte: [],
  lista: [],
  righe: [],
  coppie: {},
  voci: [],
};
/** Dicono che cos'è la nota, prima di ogni tema. */
const IN_TESTA = ["genere", "in_breve"];
/** Che cos'è un campo, detto a chi lo sta cercando fra gli altri: la sua sezione, se è riservato, un esempio. */
export const sottoCampo = (tipo: Tipo, c: Campo) =>
  [
    tipo.sezioni.find((a) => a.campi.includes(c.chiave))?.titolo,
    c.segreto && "riservato al master",
    c.aiuto || c.opzioni.map((o) => o.nome).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
/**
 * I campi di una nota, divisi per sezione: quelli di base del suo genere, anche vuoti, e quelli già scritti. Gli altri
 * stanno sotto la loro sezione, chiamati per nome. Un campo scritto resta in vista anche se
 * il genere cambia: non si perde niente di nascosto.
 */
export function Campi({
  p,
  nota,
  tipo,
  children,
  parte,
}: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  children?: ComponentChildren;
  /** La linguetta aperta; `null` è la Panoramica, niente vuol dire che questa scheda non ha linguette. */
  parte?: Linguetta | null;
}) {
  const { fm, file } = nota;
  const che = cheCose(tipo.campi, fm);
  const base = (c: Campo) => diBase(c, che);
  // In Panoramica solo l'essenziale; in una linguetta tutto quello che riguarda il suo tema, anche vuoto.
  const nominati = tipo.sezioni.flatMap((x) => x.campi);
  const dentro = new Set(tipo.sezioni.flatMap((x) => (parte?.sezioni.includes(x.titolo) ? x.campi : [])));
  // Delle sezioni di una linguetta, i campi che qui si usano: gli altri si leggono per nome sotto la loro sezione.
  const consueti = new Set(
    tipo.sezioni.flatMap((x) =>
      parte?.sezioni.includes(x.titolo)
        ? inVista(
            tipo.campi.filter((c) => x.campi.includes(c.chiave) && riguarda(c, che)),
            che,
            p.indice.usati(tipo.id),
          )
        : [],
    ),
  );
  const visti = tipo.campi.filter((c) => {
    if (aParte(c)) return false;
    const suo = Object.hasOwn(fm, c.chiave);
    if (parte) return dentro.has(c.chiave) && (suo || consueti.has(c));
    return base(c) || (suo && (parte === undefined || !nominati.includes(c.chiave)));
  });
  const cercabile = (c: Campo) => (parte ? dentro.has(c.chiave) : parte === undefined);
  const assenti = tipo.campi.filter((c) => cercabile(c) && !aParte(c) && riguarda(c, che) && !visti.includes(c));
  const testa = visti.filter((c) => IN_TESTA.includes(c.chiave));
  const sezioni = perSezione(
    tipo,
    visti.filter((c) => !testa.includes(c)),
    tipo.sezioni.length ? "Altri dettagli" : "",
  );
  // Un campo di base vuoto si vede comunque: nella nota non serve.
  const fisso = (c: Campo) => (parte ? consueti.has(c) : base(c));
  const scrivi = (c: Campo, v: unknown) => void p.note.scriviCampo(nota, c, v, !fisso(c));
  const aggiungi = (c: Campo) => {
    p.schermo.fuoco = file.path + c.chiave;
    scrivi(c, VUOTO[c.tipo]);
  };
  /** Il campo appena aggiunto aspetta di essere scritto: il cursore è già lì. */
  const appenaNato = (c: Campo) => (el: HTMLElement | null) => {
    if (!el?.isShown() || p.schermo.fuoco !== file.path + c.chiave) return;
    p.schermo.fuoco = "";
    prontoDentro(el);
  };
  const riga = (c: Campo) => (
    <div key={c.chiave}>
      <dt>
        {c.etichetta}
        {c.segreto && <Segreto />}
      </dt>
      <dd ref={appenaNato(c)}>
        {c.tipo === "righe" ? (
          <RigheDi p={p} nota={nota} campo={c} />
        ) : (
          <CampoNota p={p} campo={c} valore={fm[c.chiave]} scrivi={(v) => scrivi(c, v)} />
        )}
        {p.carattere.ha(tipo.id, c.chiave) && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`${c.etichetta}: genera`}
            onClick={() =>
              void p.carattere
                .tira(c.chiave, testo(fm[c.chiave]), tipo.id, fm)
                .then((v) => v && scrivi(c, eElenco(c) ? aElenco(c, v) : v))
            }
          >
            <Icona nome="dices" />
          </button>
        )}
        {c.chiave === tipo.data ? (
          <Quando p={p} data={testo(fm[c.chiave])} />
        ) : (
          <Anni p={p} nota={nota} campo={c.chiave} />
        )}
        {c.chiave === "genere" && <small>{tipo.generi.find((g) => g.nome === fm.genere)?.descrizione}</small>}
        {!fisso(c) && !leggibile(c, fm[c.chiave]) && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`Rimuovi ${c.etichetta}`}
            onClick={() =>
              void p.note.cambiaFm(file, (x) => {
                delete x[c.chiave];
              })
            }
          >
            <Icona nome="x" />
          </button>
        )}
      </dd>
    </div>
  );
  // Le sezioni in cui non c'è ancora niente: i loro campi si vedono per nome.
  const resto = perSezione(tipo, assenti).filter((x) => !sezioni.some((y) => y.titolo === x.titolo));
  return (
    <>
      {testa.length > 0 && <dl class="gdr-campi">{testa.map(riga)}</dl>}
      {sezioni.map((a) => {
        const altri = assenti.filter((c) => tipo.sezioni.find((x) => x.titolo === a.titolo)?.campi.includes(c.chiave));
        return (
          <section key={a.titolo} class="gdr-tema">
            {a.titolo && <h3>{a.titolo}</h3>}
            <dl class="gdr-campi">{a.campi.map(riga)}</dl>
            <Manca p={p} nota={nota} tipo={tipo} campi={altri} comincia={aggiungi} />
          </section>
        );
      })}
      {(parte === undefined || parte?.pezzi.includes("assi")) && <Assi p={p} nota={nota} tipo={tipo} tutti />}
      {children}
      {resto.map(({ titolo, campi }) => (
        <section key={titolo} class="gdr-tema">
          <h3>{titolo}</h3>
          <Manca p={p} nota={nota} tipo={tipo} campi={campi} comincia={aggiungi} />
        </section>
      ))}
    </>
  );
}
