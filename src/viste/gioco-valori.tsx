/** @file Valori del regolamento: modifica, origine e statblock di Atlas. */
import type { TFile } from "obsidian";
import { useEffect, useRef } from "preact/hooks";
import { pezzi } from "../cuore/agganci";
import { leggibile, type Campo, type Modulo } from "../cuore/modello";
import { oggetto, testo, type Dati } from "../cuore/valori";
import { Conferma } from "../finestre/conferma";
import type Nucleo from "../main";
import type { Origine } from "../servizi/agganci";
import type { StatblockAtlas } from "../servizi/atlas";
import type { Nota } from "../servizi/indice";
import { CampoNota } from "./campo";
import { Icona, LinkNota } from "./comuni";

/** Le coppie di valori sono in sola lettura; la modifica avviene nello statblock di Atlas. */
const scrivibile = (c: Campo) => c.tipo !== "coppie";

type PropsModifica = {
  p: Nucleo;
  campi: Campo[];
  /** Valori mostrati, derivati o manuali. */
  dati: Dati;
  /** Valori manuali. */
  mano: Dati;
  scrivi: (chiave: string, v: unknown) => void;
};
/** Campi del regolamento in modifica. I valori correlati, come le sei caratteristiche, sono raggruppati in una riga. */
export function ModificaValori({ p, campi, dati, mano, scrivi }: PropsModifica) {
  return (
    <>
      {[true, false].map((insieme) => (
        <dl key={String(insieme)} class={`gdr-campi ${insieme ? "gdr-insieme" : "gdr-fitti"}`}>
          {campi
            .filter((c) => scrivibile(c) && !!c.gruppo === insieme)
            .map((c) => (
              <div key={c.chiave}>
                <dt>{c.etichetta}</dt>
                <dd>
                  {c.tipo === "voci" ? (
                    <VociNota campo={c} valore={mano[c.chiave]} scrivi={(v) => scrivi(c.chiave, v)} />
                  ) : (
                    // Il valore manuale sostituisce quello derivato, mostrato quando il campo è vuoto.
                    <CampoNota
                      p={p}
                      campo={{ ...c, aiuto: leggibile(c, dati[c.chiave]) || c.aiuto }}
                      valore={mano[c.chiave]}
                      scrivi={(v) => scrivi(c.chiave, v)}
                    />
                  )}
                </dd>
              </div>
            ))}
        </dl>
      ))}
    </>
  );
}

/** Origine dei valori derivati dal mondo o dal catalogo. */
export function DaDove({ p, nota, m }: { p: Nucleo; nota: Nota; m: Modulo }) {
  const { visti, mano } = p.agganci.di(nota);
  const da = new Map<Origine, string[]>();
  for (const c of m.campi[nota.tipo] ?? [])
    for (const x of visti.get(c.chiave) ?? []) {
      const suoi = da.get(x.da) ?? [];
      // Le sigle conservano le maiuscole.
      const nome = /^\p{Lu}{2}/u.test(c.etichetta) ? c.etichetta : c.etichetta.toLowerCase();
      if (!suoi.includes(nome)) suoi.push(nome);
      da.set(x.da, suoi);
    }
  const note = [...da].filter((x): x is [Nota, string[]] => "file" in x[0]);
  if (!da.size) return null;
  return (
    <div class="gdr-da-dove">
      {note.map(([n, che]) => (
        <span key={n.file.path}>
          <Icona nome="corner-down-right" /> Da <LinkNota p={p} nota={n} da={nota.file.path} />: {che.join(", ")}
        </span>
      ))}
      {Object.keys(mano).length > 0 && (
        <button
          class="gdr-lieve gdr-piccolo"
          title="Restano solo i valori derivati dal mondo e dal catalogo"
          onClick={() =>
            new Conferma(
              p.app,
              `Rimuovere i valori scritti a mano di «${nota.nome}»?`,
              [
                `${(m.campi[nota.tipo] ?? [])
                  .filter((c) => c.chiave in mano)
                  .map((c) => c.etichetta)
                  .join(", ")}. Restano i valori derivati dal mondo e dal catalogo.`,
              ],
              "Rimuovi",
              () => void p.agganci.soloDalMondo(nota),
            ).open()
          }
        >
          Rimuovi i valori scritti a mano
        </button>
      )}
    </div>
  );
}

/** Elenco di voci con nome e testo. Una voce vuota è rimossa. */
function VociNota({ campo, valore, scrivi }: { campo: Campo; valore: unknown; scrivi: (v: unknown) => unknown }) {
  const voci = pezzi(campo, valore).map((x) => ({ nome: testo(oggetto(x).nome), testo: testo(oggetto(x).testo) }));
  const metti = (i: number, k: "nome" | "testo", t: string) => {
    const nuove = [...voci];
    nuove[i] = { ...(nuove[i] ?? { nome: "", testo: "" }), [k]: t.trim() };
    const piene = nuove.filter((x) => x.nome || x.testo);
    scrivi(piene.length ? piene : null);
  };
  return (
    <div class="gdr-voci-nota">
      {[...voci, { nome: "", testo: "" }].map((x, i) => (
        <div key={i}>
          <input
            type="text"
            aria-label={`${campo.etichetta}, ${i + 1}: nome`}
            placeholder={i < voci.length ? "Nome" : "Aggiungi un nome"}
            defaultValue={x.nome}
            onChange={(e) => metti(i, "nome", e.currentTarget.value)}
          />
          {i < voci.length && (
            <textarea
              rows={2}
              aria-label={`${x.nome}: che cosa fa`}
              placeholder="Effetto"
              defaultValue={x.testo}
              onChange={(e) => metti(i, "testo", e.currentTarget.value)}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/** Statblock di Atlas nella scheda, modificabile. I valori sono memorizzati nelle proprietà della nota. */
export function Statblock({ p, nota, img }: { p: Nucleo; nota: Nota; img: TFile | null }) {
  const r = useRef<HTMLDivElement>(null);
  const disegno = useRef<StatblockAtlas | null>(null);
  // Valori mostrati, usati per rilevare le modifiche.
  const mostrati = useRef<Dati>({});
  const cosa = () => {
    const values = (mostrati.current = JSON.parse(JSON.stringify(nota.fm)) as Dati);
    return {
      templateId: testo(nota.fm["atlas-template"]),
      values,
      art: { src: img && p.app.vault.getResourcePath(img), onChoose: () => p.note.scegliImmagine(nota.file) },
      onChange: (nuovi: Dati) => {
        const prima = mostrati.current;
        mostrati.current = nuovi;
        void p.note.cambiaFm(nota.file, (fm) => {
          // Scrive solo i valori modificati, per non sovrascrivere cambiamenti esterni.
          for (const k of new Set([...Object.keys(prima), ...Object.keys(nuovi)])) {
            if (JSON.stringify(prima[k]) === JSON.stringify(nuovi[k])) continue;
            if (k in nuovi) fm[k] = nuovi[k];
            else delete fm[k];
          }
        });
      },
    };
  };
  useEffect(() => {
    disegno.current = r.current && p.atlas.disegnaStatblock(r.current, cosa());
    return () => disegno.current?.destroy();
  }, []);
  const scritto = JSON.stringify(nota.fm) + (img?.path ?? "");
  useEffect(() => disegno.current?.update(cosa()), [scritto]);
  return <div ref={r} class="gdr-statblock" />;
}
