/** @file Accesso rapido alle tabelle. */
import { useState } from "preact/hooks";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { senzaLink } from "../cuore/modello";
import { testo, perNome } from "../cuore/valori";
import { Md, Sezione } from "./comuni";
import { Tieni } from "./generatori";

/** Tutte le tabelle a portata di mano; `prendi` riceve il risultato, se serve altrove. */
export function TabelleRapide({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  // Prima quelle che valgono dove sta il gruppo.
  const qui = p.qui.intorno("tabella"),
    di = (n: Nota) => Number(qui.some((x) => x.file === n.file));
  const tt = p.indice.diTipo("tabella").sort((a, b) => di(b) - di(a) || perNome(a, b)),
    [ultima, setUltima] = useState("");
  if (!tt.length) return null;
  const e = p.tabelle.esiti.get(ultima);
  return (
    <Sezione p={p} titolo="Tabelle" chiusa>
      <div class="gdr-riga">
        {tt.map((t) => (
          <button
            key={t.file.path}
            class="gdr-piccolo"
            onClick={() => void p.tabelle.tira(t.file.path).then(() => setUltima(t.file.path))}
          >
            {t.nome} {di(t) > 0 && <small>di qui</small>}
          </button>
        ))}
      </div>
      {e && (
        <div class="gdr-riga">
          <Md p={p} testo={e.testo} path={ultima} classe="gdr-esito" />
          {prendi && (
            <button class="gdr-piccolo" onClick={() => prendi(e.testo)}>
              Aggiungi agli appunti
            </button>
          )}
          <Tieni
            key={`${ultima}${e.numero}${e.testo}`}
            p={p}
            tipo={p.config.tipo(testo(p.indice.nota(ultima)?.fm.esce))?.id ?? ""}
            nome=""
            campi={{ in_breve: senzaLink(e.testo) }}
          />
        </div>
      )}
    </Sezione>
  );
}
