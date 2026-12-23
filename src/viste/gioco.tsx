import { useState } from "preact/hooks";
import { rendi, rendiCompleto } from "../cuore/modelli";
import { oggetto, pieno, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { CampoNota } from "./campo";
import { Icona, Md } from "./comuni";

/** La parte del gioco: la scheda del modulo, i tiri, e i campi quando si modifica. */
export function Gioco({ p, path }: { p: Nucleo; path: string }) {
  const [apri, setApri] = useState(p.schermo.aperte.has(path));
  const nota = p.indice.nota(path)!,
    m = p.config.modulo,
    campi = m?.campi[nota.tipo];
  if (!m || !campi?.length) return null;
  const dati = oggetto(oggetto(nota.fm.gioco)[m.id]),
    scritta = Object.values(dati).some(pieno),
    scheda = m.schede[nota.tipo];
  const cambia = () => {
    if (apri) p.schermo.aperte.delete(path);
    else p.schermo.aperte.add(path);
    setApri(!apri);
  };
  if (!scritta && !apri)
    return (
      <button class="gdr-lieve" onClick={cambia}>
        <Icona nome="plus" /> Dati di {m.nome}
      </button>
    );
  const tiri = (m.tiri[nota.tipo] ?? []).flatMap((t) => {
    const f = rendiCompleto(t.formula, dati);
    const r = t.riesce ? rendiCompleto(t.riesce, dati) : "";
    return f && r !== null ? [{ nome: t.nome, f, r }] : [];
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
          {campi.map((c) => (
            <div key={c.chiave}>
              <dt>{c.etichetta}</dt>
              <dd>
                <CampoNota p={p} campo={c} chiave={`gioco.${m.id}.${c.chiave}`} valore={dati[c.chiave]} path={path} />
              </dd>
            </div>
          ))}
        </dl>
      ) : scheda ? (
        <Md
          p={p}
          testo={rendi(scheda, Object.fromEntries(Object.entries(dati).filter(([, v]) => pieno(v))))}
          path={path}
        />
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
