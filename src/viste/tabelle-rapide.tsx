import { useState } from "preact/hooks";
import type Nucleo from "../main";
import { Md, Sezione } from "./comuni";

/** Tutte le tabelle a portata di mano; `prendi` riceve il risultato, se serve altrove. */
export function TabelleRapide({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const tt = p.indice.diTipo("tabella").sort((a, b) => a.nome.localeCompare(b.nome)),
    [ultima, setUltima] = useState("");
  if (!tt.length) return null;
  const e = p.tabelle.esiti.get(ultima);
  return (
    <Sezione titolo="Tabelle">
      <div class="gdr-riga">
        {tt.map((t) => (
          <button
            key={t.file.path}
            class="gdr-piccolo"
            onClick={() => void p.tabelle.tira(t.file.path).then(() => setUltima(t.file.path))}
          >
            {t.nome}
          </button>
        ))}
      </div>
      {e && (
        <div class="gdr-riga">
          <Md p={p} testo={e.testo} path={ultima} classe="gdr-esito" />
          {prendi && (
            <button class="gdr-piccolo" onClick={() => prendi(e.testo)}>
              Nelle note
            </button>
          )}
        </div>
      )}
    </Sezione>
  );
}
