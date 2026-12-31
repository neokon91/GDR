/** @file Pannello dei dadi. */
import { useState } from "preact/hooks";
import { racconta } from "../cuore/dadi";
import type Nucleo from "../main";
import { diceEsito } from "../servizi/dadi";
import { Sezione } from "./comuni";

export function Dadi({ p }: { p: Nucleo }) {
  const base = p.config.modulo?.dado ?? "1d20",
    [f, setF] = useState(base);
  return (
    <Sezione p={p} titolo="Dadi" chiusa>
      <form
        class="gdr-riga"
        onSubmit={(e) => {
          e.preventDefault();
          p.dadi.tira(f);
        }}
      >
        <input type="text" aria-label="Formula dei dadi" value={f} onInput={(e) => setF(e.currentTarget.value)} />
        <button type="submit">Tira</button>
      </form>
      <div class="gdr-riga">
        {["1d4", "1d6", "1d8", "1d10", "1d12", "1d20", "1d100"].map((d) => (
          <button key={d} class="gdr-piccolo" onClick={() => p.dadi.tira(d)}>
            {d.slice(1)}
          </button>
        ))}
      </div>
      <ol class="gdr-tiri">
        {p.dadi.ultimi.map((t) => (
          <li key={t.id}>
            <b>{t.totale}</b>{" "}
            <span>
              {t.nome || t.formula}
              {diceEsito(t.esito)}
              {t.detto && ` · ${t.detto}`}
            </span>{" "}
            <small>{racconta(t)}</small>
          </li>
        ))}
      </ol>
    </Sezione>
  );
}
