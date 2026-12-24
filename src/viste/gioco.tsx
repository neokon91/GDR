import type { TFile } from "obsidian";
import { useEffect, useRef, useState } from "preact/hooks";
import { conDadi } from "../cuore/catalogo";
import { tira } from "../cuore/dadi";
import { leggiGioco, modelloAtlas, scriviGioco } from "../cuore/gioco";
import { rendi, rendiCompleto } from "../cuore/modelli";
import { pieno, testo, type Dati } from "../cuore/valori";
import type { StatblockAtlas } from "../servizi/atlas";
import type { Nota } from "../servizi/indice";
import { riguarda, type Campo } from "../cuore/modello";
import type Nucleo from "../main";
import { CampoNota } from "./campo";
import { Icona, Md } from "./comuni";

/** Coppie e voci sono elenchi: qui si leggono, si modificano nello statblock di Atlas. */
const scrivibile = (c: Campo) => c.tipo !== "coppie" && c.tipo !== "voci";

/** La parte del gioco: la scheda del modulo, i tiri, e i campi quando si modifica. */
export function Gioco({ p, path, img }: { p: Nucleo; path: string; img: TFile | null }) {
  const [apri, setApri] = useState(p.schermo.aperte.has(path));
  const nota = p.indice.nota(path)!,
    m = p.config.modulo,
    // Un valore già scritto resta, anche se il genere dell'oggetto è cambiato.
    scritti = m ? leggiGioco(nota.fm, m, nota.tipo) : {},
    campi = m?.campi[nota.tipo]?.filter((c) => riguarda(c, [testo(nota.fm.genere)]) || pieno(scritti[c.chiave]));
  if (!m || !campi?.length) return null;
  const dati = scritti,
    scritta = Object.values(dati).some(pieno),
    scheda = m.schede[nota.tipo];
  const scrivi = (chiave: string, v: unknown) =>
    void p.note.cambiaFm(nota.file, (fm) => scriviGioco(fm, m, nota.tipo, { [chiave]: v }, nota.nome));
  // Con Atlas i numeri si scrivono nel suo statblock, qui dentro: il nostro modulo serve dove Atlas non c'è.
  const nostro = p.atlas.nellaScheda(nota);
  const sulCampo = !!modelloAtlas(nota.fm, m, nota.tipo) && !!p.atlas.api?.statblocks?.sheet;
  const comincia = () => {
    if (sulCampo) void p.note.cambiaFm(nota.file, (fm) => scriviGioco(fm, m, nota.tipo, {}, nota.nome));
    else cambia();
  };
  const daCatalogo = p.contenuti.voci().some((v) => p.contenuti.scambiaNumeri(v, nota.tipo)) && (
    <button class="gdr-lieve gdr-piccolo" onClick={() => p.contenuti.consulta(null, nota)}>
      <Icona nome="book-open" /> Copia i numeri dal catalogo
    </button>
  );
  const cambia = () => {
    if (apri) p.schermo.aperte.delete(path);
    else p.schermo.aperte.add(path);
    setApri(!apri);
  };
  if (!scritta && !apri && !nostro)
    return (
      <div class="gdr-riga">
        <button class="gdr-lieve gdr-piccolo" onClick={comincia}>
          <Icona nome="plus" /> Dati di {m.nome}
        </button>
        {daCatalogo}
      </div>
    );
  if (nostro)
    return (
      <div class="gdr-gioco">
        <div class="gdr-testa">
          <b>{m.nome}</b>
          {daCatalogo}
        </div>
        <Statblock key={path} p={p} nota={nota} img={img} />
      </div>
    );
  // Sul computer lo statblock lo disegna Atlas, in cima alla nota: ripeterlo qui sarebbe solo rumore.
  const daAtlas = !!modelloAtlas(nota.fm, m, nota.tipo) && !!p.atlas.api;
  const tiri = (m.tiri[nota.tipo] ?? []).flatMap((t) => {
    const f = rendiCompleto(t.formula, dati);
    const r = t.riesce ? rendiCompleto(t.riesce, dati) : "";
    // Un valore che non è un dado («tagliente») non diventa un bottone che non funziona.
    // Nello statblock di Atlas i dadi si tirano già; qui restano solo i tiri che riescono o falliscono.
    if (daAtlas && !r) return [];
    return f && r !== null && tira(f) ? [{ nome: t.nome, f, r }] : [];
  });
  return (
    <div class="gdr-gioco">
      <div class="gdr-testa">
        <b>{m.nome}</b>
        <button class="gdr-lieve" onClick={cambia}>
          {apri ? "Fatto" : "Modifica"}
        </button>
      </div>
      {apri ? (
        // I valori che stanno insieme (le sei caratteristiche) restano insieme, in una riga loro.
        [true, false].map((insieme) => (
          <dl key={String(insieme)} class={`gdr-campi ${insieme ? "gdr-insieme" : "gdr-fitti"}`}>
            {campi
              .filter((c) => scrivibile(c) && !!c.gruppo === insieme)
              .map((c) => (
                <div key={c.chiave}>
                  <dt>{c.etichetta}</dt>
                  <dd>
                    <CampoNota p={p} campo={c} valore={dati[c.chiave]} scrivi={(v) => scrivi(c.chiave, v)} />
                  </dd>
                </div>
              ))}
          </dl>
        ))
      ) : daAtlas ? (
        <p class="gdr-piano">I numeri sono nello statblock in cima alla nota: si cambiano anche da lì.</p>
      ) : scheda ? (
        <Md p={p} testo={conDadi(rendi(scheda, dati), m.dado)} path={path} />
      ) : (
        <p>
          {campi
            .filter((c) => pieno(dati[c.chiave]))
            .map((c) => `${c.etichetta}: ${testo(dati[c.chiave])}`)
            .join(" · ")}
        </p>
      )}
      {!apri && tiri.length > 0 && (
        <div class="gdr-riga">
          {tiri.map((t) => (
            <button key={t.nome} onClick={() => p.dadi.tira(t.f, `${nota.nome}: ${t.nome}`, t.r)}>
              {t.nome}{" "}
              <small>
                {t.f}
                {t.r && ` ${t.r}`}
              </small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Lo statblock di Atlas dentro la scheda: si legge, si tira e si modifica qui. I valori restano le proprietà della nota. */
function Statblock({ p, nota, img }: { p: Nucleo; nota: Nota; img: TFile | null }) {
  const r = useRef<HTMLDivElement>(null);
  const disegno = useRef<StatblockAtlas | null>(null);
  // Quello che lo statblock mostra adesso: con questo si confronta ogni modifica.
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
          // Solo quello che è cambiato qui: il resto può averlo toccato qualcun altro nel frattempo.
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
