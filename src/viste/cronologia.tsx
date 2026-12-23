import { useState } from "preact/hooks";
import { cronologia } from "../cuore/tempo";
import type Nucleo from "../main";
import type { NotaDatata } from "../servizi/tempo";
import { LinkNota, Sezione } from "./comuni";

const PRIME = 150;
/** Tutto quello che ha una data, in fila, con «oggi» al suo posto. */
export function Cronologia({ p }: { p: Nucleo }) {
  const [tipo, setTipo] = useState("");
  const [tutte, setTutte] = useState(false);
  const note = p.indice.nelTempo();
  const tipi = [...new Set(note.map((n) => n.tipo))].flatMap((id) => p.config.tipo(id) ?? []);
  const { datate, senza } = cronologia(p.config.calendario, tipo ? note.filter((n) => n.tipo === tipo) : note);
  const oggi = p.tempo.oggi();
  // Con molte date si parte da quelle attorno a oggi: il resto è a un tocco.
  const qui = oggi === null ? datate.length : datate.findIndex((x) => x.data.giorno > oggi);
  const centro = qui < 0 ? datate.length : qui;
  const da = tutte ? 0 : Math.max(0, Math.min(centro - PRIME / 2, datate.length - PRIME));
  const viste = tutte ? datate : datate.slice(da, da + PRIME);
  if (!note.length)
    return (
      <p class="gdr-piano">
        Ancora niente. Scrivi «Quando» in un evento, o «Entro quando» in una missione: per esempio 12 marzo 1021.
      </p>
    );
  const riga = (n: NotaDatata, quando: string) => (
    <li key={n.file.path}>
      <span class="gdr-quando">{quando}</span>
      <LinkNota p={p} nota={n} />
      {p.tempo.quanto(n.data) && <small>{p.tempo.quanto(n.data)}</small>}
    </li>
  );
  const adesso = oggi !== null && (
    <li key="oggi" class="gdr-adesso">
      <span class="gdr-quando">{p.dati.oggi}</span>
      <b>Oggi</b>
    </li>
  );
  return (
    <>
      {tipi.length > 1 && (
        <div class="gdr-riga">
          <span class="gdr-piano">Mostra solo</span>
          {tipi.map((t) => (
            <button
              key={t.id}
              class={tipo === t.id ? "gdr-piccolo" : "gdr-lieve"}
              aria-pressed={tipo === t.id}
              onClick={() => setTipo(tipo === t.id ? "" : t.id)}
            >
              {t.cartella.split("/").pop()}
            </button>
          ))}
        </div>
      )}
      <ol class="gdr-cronologia">
        {viste.filter((x) => oggi === null || x.data.giorno <= oggi).map((x) => riga(x.nota, x.nota.data))}
        {adesso}
        {oggi !== null && viste.filter((x) => x.data.giorno > oggi).map((x) => riga(x.nota, x.nota.data))}
      </ol>
      {viste.length < datate.length && (
        <button class="gdr-inizio" onClick={() => setTutte(true)}>
          Mostra tutte e {datate.length}
        </button>
      )}
      {senza.length > 0 && (
        <Sezione titolo="Senza una data">
          <ul class="gdr-cronologia">{senza.map((n) => riga(n, n.data))}</ul>
        </Sezione>
      )}
    </>
  );
}
