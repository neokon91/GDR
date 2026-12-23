import { useState } from "preact/hooks";
import { conDadi } from "../cuore/catalogo";
import { tira } from "../cuore/dadi";
import { leggiGioco, modelloAtlas, scriviGioco } from "../cuore/gioco";
import { rendi, rendiCompleto } from "../cuore/modelli";
import { pieno, testo } from "../cuore/valori";
import { riguarda, type Campo } from "../cuore/modello";
import type Nucleo from "../main";
import { CampoNota } from "./campo";
import { Icona, Md } from "./comuni";

/** Coppie e voci sono elenchi: qui si leggono, si modificano nello statblock di Atlas. */
const scrivibile = (c: Campo) => c.tipo !== "coppie" && c.tipo !== "voci";

/** La parte del gioco: la scheda del modulo, i tiri, e i campi quando si modifica. */
export function Gioco({ p, path }: { p: Nucleo; path: string }) {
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
  const cambia = () => {
    if (apri) p.schermo.aperte.delete(path);
    else p.schermo.aperte.add(path);
    setApri(!apri);
  };
  if (!scritta && !apri)
    return (
      <button class="gdr-lieve gdr-inizio" onClick={cambia}>
        <Icona nome="plus" /> Dati di {m.nome}
      </button>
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
        <dl class="gdr-campi gdr-fitti">
          {campi.filter(scrivibile).map((c) => (
            <div key={c.chiave}>
              <dt>{c.etichetta}</dt>
              <dd>
                <CampoNota campo={c} valore={dati[c.chiave]} scrivi={(v) => scrivi(c.chiave, v)} />
              </dd>
            </div>
          ))}
        </dl>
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
