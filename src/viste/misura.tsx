/** @file Adattamento delle statistiche di una creatura al grado di sfida. */
import { useState } from "preact/hooks";
import { scriviGioco } from "../cuore/gioco";
import { adatta, CORPORATURE, gradi, misura, type Corporatura } from "../cuore/misura";
import type { Modulo } from "../cuore/modello";
import { pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";

/** Si sceglie quanto dev'essere forte, e i numeri vengono da sé: da zero, o da quelli che ha già. */
export function Misura({ p, nota, m, dati }: { p: Nucleo; nota: Nota; m: Modulo; dati: Dati }) {
  const [aperto, setAperto] = useState(false),
    [scelto, setScelto] = useState(""),
    [forma, setForma] = useState<Corporatura>("equilibrata");
  const tutti = gradi(m.regole);
  if (!tutti.length || !m.campi[nota.tipo]?.some((c) => c.chiave === "gs")) return null;
  const ora = testo(dati.gs),
    haNumeri = pieno(dati.pf) && tutti.includes(ora),
    gs = scelto || (tutti.includes(ora) ? ora : "1");
  if (!aperto)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setAperto(true)}>
        <Icona nome="scale" /> {haNumeri ? "Cambia grado di sfida" : "Statistiche per grado di sfida"}
      </button>
    );
  const nuovi = haNumeri ? adatta(m.regole, gs, dati) : misura(m.regole, gs, forma, dati),
    poi = { ...dati, ...nuovi },
    t = m.regole.sfida!.tipici[gs]!;
  return (
    <form
      class="gdr-misura"
      onSubmit={(e) => {
        e.preventDefault();
        setAperto(false);
        setScelto("");
        void p.note.cambiaFm(nota.file, (fm) => scriviGioco(fm, m, nota.tipo, nuovi, nota.nome));
      }}
    >
      <div class="gdr-riga">
        <label>
          GS{" "}
          <select value={gs} onChange={(e) => setScelto(e.currentTarget.value)}>
            {tutti.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {!haNumeri && (
          <select
            aria-label="Corporatura"
            value={forma}
            onChange={(e) => setForma(e.currentTarget.value as Corporatura)}
          >
            {Object.keys(CORPORATURE).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
        <button class="mod-cta" disabled={!Object.keys(nuovi).length}>
          {haNumeri ? `Portala a GS ${gs}` : "Applica le statistiche"}
        </button>
        <button type="button" class="gdr-x clickable-icon" aria-label="Chiudi" onClick={() => setAperto(false)}>
          <Icona nome="x" />
        </button>
      </div>
      <small>
        {haNumeri && gs === ora
          ? `Adesso è GS ${ora}: CA ${testo(dati.ca)}, PF ${testo(dati.pf)}. Scegli un altro grado.`
          : `CA ${testo(poi.ca)}, PF ${testo(poi.pf)}. Un mostro di GS ${gs} di solito colpisce con +${t.colpire} e fa circa ${t.danni} danni a round. ${
              haNumeri
                ? "Le azioni restano invariate: verificare i valori nel testo."
                : "Nome e azioni si modificano in seguito."
            }`}
      </small>
    </form>
  );
}
