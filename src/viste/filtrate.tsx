// ELENCHI: un filtro si compone scegliendo, e sotto si vede subito chi risponde. Lo stesso pezzo nella gestione e nelle note.
import { useState } from "preact/hooks";
import {
  COMUNI,
  CONFRONTI,
  confrontiDi,
  leggiFiltro,
  QUESTA,
  senzaValore,
  type Condizione,
  type Confronto,
  type Criterio,
  type Filtro,
} from "../cuore/filtro";
import { senzaLink } from "../cuore/modello";
import type { Dati } from "../cuore/valori";
import { Scegli, ScegliAzione } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { opzioniDi } from "./campo";
import { BloccoRotto, ConLink, Icona, LinkNota, useMondo } from "./comuni";

const PRIME = 50;
const DOVE: Record<Criterio["specie"], string> = {
  scelta: "Scelta",
  scelte: "Scelta multipla",
  grado: "Scala",
  numero: "Numero",
  si_no: "Sì o no",
  legame: "Relazione",
  testo: "Testo",
};

/** Il valore di una condizione, chiesto nel modo del suo campo. `da`: la nota in cui sta il blocco, se c'è. */
function Valore(props: { p: Nucleo; c: Criterio; x: Condizione; da: string; cambia: (v: string) => void }) {
  const { p, c, x, da, cambia } = props;
  const nome = `Valore di ${c.nome}`;
  if (c.specie === "legame") {
    const scegli = () => {
      const tipi = new Set(c.tipi ?? []),
        note = p.indice.tutte().filter((n) => !n.altrui && (!tipi.size || tipi.has(n.tipo)));
      new Scegli<Nota | null>(
        p.app,
        [...(da ? [null] : []), ...note],
        (n) => (n ? n.nome : "Questa nota"),
        (n) => cambia(n ? p.note.link(n.file, da) : QUESTA),
        "Cerca una nota",
      ).open();
    };
    return (
      <button class="gdr-piccolo" aria-label={nome} onClick={scegli}>
        {x.valore === QUESTA ? "questa nota" : senzaLink(x.valore) || "scegli una nota…"}
      </button>
    );
  }
  if (c.specie === "numero")
    return (
      <input
        class="gdr-filtro-numero"
        type="number"
        step="any"
        aria-label={nome}
        value={x.valore}
        onInput={(e) => cambia(e.currentTarget.value)}
      />
    );
  if (c.specie === "testo" || x.come === "contiene")
    return (
      <input
        type="text"
        aria-label={nome}
        placeholder="Parola"
        value={x.valore}
        onInput={(e) => cambia(e.currentTarget.value)}
      />
    );
  const opzioni =
    c.specie === "si_no"
      ? [
          { valore: "si", nome: "sì" },
          { valore: "no", nome: "no" },
        ]
      : c.campo
        ? opzioniDi(p, c.campo)
        : c.opzioni;
  return (
    <select class="dropdown" aria-label={nome} value={x.valore} onChange={(e) => cambia(e.currentTarget.value)}>
      {!opzioni.some((o) => o.valore === x.valore) && <option value={x.valore}>{x.valore || "scegli…"}</option>}
      {opzioni.map((o) => (
        <option key={o.valore} value={o.valore}>
          {o.nome}
        </option>
      ))}
    </select>
  );
}

/** Tipo, condizioni e colonne. */
export function ComponiFiltro(props: { p: Nucleo; filtro: Filtro; da?: string; cambia: (f: Filtro) => void }) {
  const { p, filtro: f, da = "", cambia } = props;
  const cc = p.elenchi.criteri(f.tipo),
    di = (k: string) => cc.find((c) => c.chiave === k);
  const una = (i: number, x: Partial<Condizione>) =>
    cambia({ ...f, dove: f.dove.map((y, j) => (j === i ? { ...y, ...x } : y)) });
  const cerca = (titolo: string, fra: Criterio[], fai: (c: Criterio) => void) =>
    new ScegliAzione(
      p.app,
      fra.map((c) => ({ titolo: c.nome, sotto: DOVE[c.specie], fai: () => fai(c) })),
      titolo,
    ).open();
  const aggiungi = (c: Criterio) =>
    cambia({
      ...f,
      dove: [...f.dove, { campo: c.chiave, come: confrontiDi(c)[0]!, valore: c.specie === "si_no" ? "si" : "" }],
    });
  return (
    <div class="gdr-filtro">
      <label class="gdr-riga">
        <span>Mostra</span>
        <select
          class="dropdown"
          aria-label="Tipo di nota da mostrare"
          value={f.tipo}
          onChange={(e) => {
            const tipo = e.currentTarget.value,
              chiavi = new Set(p.elenchi.criteri(tipo).map((c) => c.chiave)),
              mostra = f.mostra.filter((k) => chiavi.has(k));
            // Restano le condizioni che hanno senso anche per il tipo nuovo.
            cambia({
              ...f,
              tipo,
              dove: f.dove.filter((x) => chiavi.has(x.campo)),
              mostra: mostra.length ? mostra : p.elenchi.nuovo(tipo).mostra,
              ordina: chiavi.has(f.ordina) ? f.ordina : "",
            });
          }}
        >
          <option value="">tutte le note</option>
          {p.config.modello.tipi
            .filter((t) => !t.uno)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.cartella.split("/").pop()!.toLowerCase()}
              </option>
            ))}
        </select>
      </label>
      {f.dove.map((x, i) => {
        const c = di(x.campo);
        return (
          <div key={i} class="gdr-riga gdr-condizione">
            <b>{c?.nome ?? x.campo}</b>
            {c ? (
              <>
                <select
                  class="dropdown"
                  aria-label={`Confronto di ${c.nome}`}
                  value={x.come}
                  onChange={(e) => una(i, { come: e.currentTarget.value as Confronto })}
                >
                  {confrontiDi(c).map((k) => (
                    <option key={k} value={k}>
                      {CONFRONTI[k]}
                    </option>
                  ))}
                </select>
                {!senzaValore(x.come) && <Valore p={p} c={c} x={x} da={da} cambia={(valore) => una(i, { valore })} />}
              </>
            ) : (
              <span class="gdr-errore">campo non disponibile per questo tipo</span>
            )}
            <button
              class="gdr-x clickable-icon"
              aria-label={`Togli la condizione: ${c?.nome ?? x.campo}`}
              onClick={() => cambia({ ...f, dove: f.dove.filter((_, j) => j !== i) })}
            >
              <Icona nome="x" />
            </button>
          </div>
        );
      })}
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={() => cerca("Condizione: campo o relazione", cc, aggiungi)}>
          <Icona nome="list-filter" /> Aggiungi una condizione
        </button>
        <button
          class="gdr-piccolo"
          onClick={() =>
            cerca(
              "Colonna da mostrare",
              cc.filter((c) => !f.mostra.includes(c.chiave) && c.chiave !== COMUNI.legame),
              (c) => cambia({ ...f, mostra: [...f.mostra, c.chiave] }),
            )
          }
        >
          <Icona nome="columns-3" /> Aggiungi una colonna
        </button>
      </div>
    </div>
  );
}

/** Le note che rispondono. `cambia`: mentre si compone, l'ordine e le colonne fanno parte del filtro. */
export function TabellaFiltro(props: { p: Nucleo; filtro: Filtro; da?: string; cambia?: (f: Filtro) => void }) {
  const { p, da = "", cambia } = props;
  const [ordine, setOrdine] = useState<Pick<Filtro, "ordina" | "rovescia"> | null>(null),
    [quante, setQuante] = useState(PRIME);
  const f = cambia || !ordine ? props.filtro : { ...props.filtro, ...ordine };
  const cc = p.elenchi.criteri(f.tipo),
    colonne = f.mostra.flatMap((k) => cc.find((c) => c.chiave === k) ?? []),
    note = p.elenchi.note(f, da);
  const ordina = (k: string) => {
    const x = { ordina: k, rovescia: f.ordina === k && !f.rovescia };
    if (cambia) cambia({ ...f, ...x });
    else setOrdine(x);
  };
  const testata = (k: string, nome: string) => (
    <th key={k} scope="col" aria-sort={f.ordina === k ? (f.rovescia ? "descending" : "ascending") : undefined}>
      <span class="gdr-intestazione">
        <button class="gdr-lieve gdr-piccolo" onClick={() => ordina(k)}>
          {nome} {f.ordina === k && <Icona nome={f.rovescia ? "arrow-down" : "arrow-up"} />}
        </button>
        {cambia && k && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`Togli la colonna ${nome}`}
            onClick={() => cambia({ ...f, mostra: f.mostra.filter((x) => x !== k) })}
          >
            <Icona nome="x" />
          </button>
        )}
      </span>
    </th>
  );
  if (!note.length) return <p class="gdr-piano">Nessuna nota soddisfa le condizioni.</p>;
  return (
    <>
      <div class="gdr-scorre">
        <table class="gdr-in-breve gdr-risposte">
          <thead>
            <tr>
              {testata("", "Nome")}
              {colonne.map((c) => testata(c.chiave, c.nome))}
            </tr>
          </thead>
          <tbody>
            {note.slice(0, quante).map((n) => (
              <tr key={n.file.path}>
                <th scope="row">
                  <LinkNota p={p} nota={n} da={da} />
                </th>
                {colonne.map((c) => (
                  <td key={c.chiave}>
                    <ConLink p={p} testo={p.elenchi.valore(n, c)} da={n.file.path} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note.length > quante && (
        <button class="gdr-lieve" onClick={() => setQuante(quante + PRIME)}>
          Mostra altre {Math.min(PRIME, note.length - quante)}
        </button>
      )}
    </>
  );
}

/** «Personaggi: 12». */
export const quanteNote = (p: Nucleo, f: Filtro, n: number): string => {
  const t = p.config.tipo(f.tipo),
    plurale = t?.cartella.split("/").pop() ?? "Note";
  return `${plurale}: ${n}`;
};

/** Il blocco `gdr-elenco` di una nota. Mentre si modifica non si scrive niente: si salva quando si è finito. */
export function BloccoElenco(props: { p: Nucleo; path: string; dati: Dati; errore: string; corpo: string }) {
  const { p, path, dati, errore, corpo } = props;
  useMondo(p);
  // Un blocco appena messo, ancora vuoto, si apre da compilare.
  const [bozza, setBozza] = useState<Filtro | null>(() =>
    !errore && !Object.keys(dati).length ? p.elenchi.nuovo("personaggio") : null,
  );
  if (errore) return <BloccoRotto errore={errore} />;
  const f = bozza ?? leggiFiltro(dati);
  return (
    <section class="gdr gdr-blocco-elenco">
      <div class="gdr-riga">
        <b>{quanteNote(p, f, p.elenchi.note(f, path).length)}</b>
        <span class="gdr-comandi">
          {bozza ? (
            <>
              {Object.keys(dati).length > 0 && (
                <button class="gdr-lieve gdr-piccolo" onClick={() => setBozza(null)}>
                  Annulla
                </button>
              )}
              <button
                class="mod-cta gdr-piccolo"
                onClick={() => void p.elenchi.riscrivi(path, corpo, bozza).then(() => setBozza(null))}
              >
                Salva
              </button>
            </>
          ) : (
            <button class="gdr-lieve gdr-piccolo" onClick={() => setBozza(f)}>
              <Icona nome="list-filter" /> Modifica il filtro
            </button>
          )}
        </span>
      </div>
      {bozza && <ComponiFiltro p={p} filtro={bozza} da={path} cambia={setBozza} />}
      <TabellaFiltro p={p} filtro={f} da={path} {...(bozza && { cambia: setBozza })} />
    </section>
  );
}
