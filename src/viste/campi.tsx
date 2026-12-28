import type { ComponentChildren } from "preact";
import type Nucleo from "../main";
import { ScegliAzione, type Azione } from "../finestre/scegli";
import {
  aParte,
  cheCose,
  diBase,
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
  lista: [],
  righe: [],
  coppie: {},
  voci: [],
};
/** Dicono che cos'è la nota, prima di ogni tema. */
const IN_TESTA = ["genere", "in_breve"];
/** Che cos'è un campo, detto a chi lo sta cercando fra gli altri: la sua sezione, se è riservato, un esempio. */
const sottoCampo = (tipo: Tipo, c: Campo) =>
  [
    tipo.sezioni.find((a) => a.campi.includes(c.chiave))?.titolo,
    c.segreto && "riservato al master",
    c.aiuto || c.opzioni.map((o) => o.nome).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
/** L'elenco da cui si aggiunge un campo, una sezione dopo l'altra. */
export function scegliCampo(p: Nucleo, tipo: Tipo, campi: Campo[], fai: (c: Campo) => void) {
  const ordinati = perSezione(tipo, campi).flatMap((x) => x.campi);
  new ScegliAzione(
    p.app,
    ordinati.map((c) => ({ titolo: c.etichetta, sotto: sottoCampo(tipo, c), fai: () => fai(c) })),
  ).open();
}
/** Quello che una nota può avere e non è un campo: un'immagine, una mappa, un orologio. */
export const Altro = ({ altro }: { altro: Azione[] }) => (
  <>
    {altro.length > 0 && (
      <div class="gdr-riga gdr-mancano">
        <span class="gdr-piano">Aggiungi</span>
        {altro.map((a) => (
          <button key={a.titolo} class="gdr-lieve gdr-piccolo" title={a.sotto} onClick={a.fai}>
            <Icona nome={a.icona ?? "plus"} /> {a.titolo}
          </button>
        ))}
      </div>
    )}
  </>
);

/**
 * I campi di una nota, divisi per sezione: quelli di base del suo genere, anche vuoti, e quelli già scritti. Gli altri
 * stanno dietro il «+» della loro sezione, o tutti insieme sotto «Altri campi». Un campo scritto resta in vista anche se
 * il genere cambia: non si perde niente di nascosto.
 */
export function Campi({
  p,
  nota,
  tipo,
  altro = [],
  children,
  parte,
}: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  altro?: Azione[];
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
  // Delle sezioni di una linguetta, i campi che qui si usano: quelli mai usati si cercano da «Altri campi».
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
            onClick={() => void p.carattere.tira(c.chiave, testo(fm[c.chiave])).then((v) => v && scrivi(c, v))}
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
  return (
    <>
      {testa.length > 0 && <dl class="gdr-campi">{testa.map(riga)}</dl>}
      {sezioni.map((a) => {
        const altri = assenti.filter((c) => tipo.sezioni.find((x) => x.titolo === a.titolo)?.campi.includes(c.chiave));
        return (
          <section key={a.titolo} class="gdr-tema">
            {a.titolo && (
              <h3>
                {a.titolo}
                {altri.length > 0 && (
                  <button
                    class="gdr-x clickable-icon"
                    aria-label={`${a.titolo}: aggiungi un campo`}
                    onClick={() => scegliCampo(p, tipo, altri, aggiungi)}
                  >
                    <Icona nome="plus" />
                  </button>
                )}
              </h3>
            )}
            <dl class="gdr-campi">{a.campi.map(riga)}</dl>
          </section>
        );
      })}
      {(parte === undefined || parte?.pezzi.includes("assi")) && <Assi p={p} nota={nota} tipo={tipo} tutti />}
      {children}
      {assenti.length > 0 && (
        <div class="gdr-riga gdr-mancano">
          <button class="gdr-lieve gdr-piccolo" onClick={() => scegliCampo(p, tipo, assenti, aggiungi)}>
            <Icona nome="plus" /> Altri campi
          </button>
        </div>
      )}
      {!parte && <Altro altro={altro} />}
    </>
  );
}
