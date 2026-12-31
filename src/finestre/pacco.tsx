/** @file Finestra di esportazione di un'avventura. */
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useMemo, useState } from "preact/hooks";
import type { Pacco } from "../cuore/pacco";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";

/** Un'avventura da dare a un altro master: si vede che cosa parte, e si sceglie. */
export class FinestraCondividi extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Condividi «${this.nota.nome}»`);
    render(<Scegli p={this.p} nota={this.nota} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Scegli({ p, nota, chiudi }: { p: Nucleo; nota: Nota; chiudi: () => void }) {
  const parti = useMemo(() => p.pacchi.raccogli(nota), []),
    [si, setSi] = useState(() => new Set(parti.filter((x) => x.subito && !x.perche).map((x) => x.nota.file.path))),
    [lavora, setLavora] = useState(false),
    fuori = parti.filter((x) => x.perche),
    sua = nota.file.path;
  const elenco = (titolo: string, quali: typeof parti) => {
    if (!quali.length) return null;
    return (
      <>
        <h4>{titolo}</h4>
        <div class="gdr-parti">
          {quali.map(({ nota: n }) => (
            <label key={n.file.path}>
              <input
                type="checkbox"
                checked={si.has(n.file.path)}
                disabled={n.file.path === sua}
                onChange={(e) => {
                  const nuove = new Set(si);
                  if (e.currentTarget.checked) nuove.add(n.file.path);
                  else nuove.delete(n.file.path);
                  setSi(nuove);
                }}
              />{" "}
              <span>
                {n.nome} <small class="gdr-piano">{p.config.tipo(n.tipo)?.nome.toLowerCase()}</small>
              </span>
            </label>
          ))}
        </div>
      </>
    );
  };
  const vai = async () => {
    setLavora(true);
    try {
      const scelte = parti.flatMap((x) => (si.has(x.nota.file.path) ? [x.nota] : []));
      p.pacchi.avvisa(await p.pacchi.condividi(nota, scelte), scelte.length, fuori.length);
      chiudi();
    } catch (e) {
      new Notice(`Impossibile preparare il file: ${(e as Error).message}`);
      setLavora(false);
    }
  };
  return (
    <div class="gdr">
      <p class="gdr-piano">
        Il file contiene le note complete, segreti compresi. Sono esclusi i progressi della campagna: scene giocate,
        indizi trovati, atteggiamenti, esiti. Verificare che i testi non contengano riferimenti al proprio gruppo.
      </p>
      {elenco(
        "Nell'avventura",
        parti.filter((x) => x.subito && !x.perche),
      )}
      {elenco(
        "Citate da queste note",
        parti.filter((x) => !x.subito && !x.perche),
      )}
      {fuori.length > 0 && (
        <p class="gdr-piano">
          Esclusi, perché tratti da un manuale: {fuori.map((x) => x.nota.nome).join(", ")}. Nel testo ne resta il nome.
        </p>
      )}
      <div class="modal-button-container">
        <button class="mod-cta" disabled={lavora} onClick={() => void vai()}>
          {lavora ? "Preparo il file…" : `Crea il file con ${si.size} ${si.size === 1 ? "nota" : "note"}`}
        </button>
      </div>
    </div>
  );
}

/** Un'avventura che arriva: che cosa contiene, e che cosa fare dei nomi che ci sono già. */
export class FinestraImporta extends Modal {
  constructor(
    private p: Nucleo,
    private pacco: Pacco & { sconosciute: number },
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Importa «${this.pacco.nome}»`);
    render(<Importa p={this.p} pacco={this.pacco} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Importa({ p, pacco, chiudi }: { p: Nucleo; pacco: Pacco & { sconosciute: number }; chiudi: () => void }) {
  const doppie = useMemo(() => p.pacchi.doppie(pacco), []),
    [mie, setMie] = useState(false),
    [lavora, setLavora] = useState(false),
    per = new Map<string, string[]>();
  for (const n of pacco.note) {
    const t = p.config.tipo(n.tipo)?.cartella ?? n.tipo;
    per.set(t, [...(per.get(t) ?? []), n.nome]);
  }
  const gioco = p.config.moduli.find((m) => m.id === pacco.gioco)?.nome;
  const vai = async () => {
    setLavora(true);
    const { avventura, quante } = await p.pacchi.importa(pacco, mie);
    new Notice(`Aggiunte ${quante} note al mondo.`);
    chiudi();
    if (avventura) await p.note.apri(avventura);
  };
  return (
    <div class="gdr">
      {[...per].map(([t, nomi]) => (
        <p key={t}>
          <b>{t}:</b> {nomi.join(", ")}
        </p>
      ))}
      {gioco && pacco.gioco !== p.dati.gioco && (
        <p class="gdr-piano">È scritta per {gioco}: i valori di quel gioco restano nelle note, ma qui non si vedono.</p>
      )}
      {pacco.sconosciute > 0 && (
        <p class="gdr-piano">
          {pacco.sconosciute} {pacco.sconosciute === 1 ? "nota è di un tipo" : "note sono di un tipo"} che questo vault
          non ha, e {pacco.sconosciute === 1 ? "resta" : "restano"} fuori.
        </p>
      )}
      {doppie.length > 0 && (
        <fieldset class="gdr-origine">
          <legend>Nomi già presenti</legend>
          <small class="gdr-piano">
            {doppie.slice(0, 8).join(", ")}
            {doppie.length > 8 && ` e altri ${doppie.length - 8}`}
          </small>
          <label>
            <input type="radio" name="doppie" checked={!mie} onChange={() => setMie(false)} /> Aggiungi anche queste,
            con il nome dell'avventura accanto
          </label>
          <label>
            <input type="radio" name="doppie" checked={mie} onChange={() => setMie(true)} /> Usa le note esistenti
          </label>
        </fieldset>
      )}
      <div class="modal-button-container">
        <button class="mod-cta" disabled={lavora} onClick={() => void vai()}>
          {lavora ? "Aggiungo le note…" : "Aggiungi al mondo"}
        </button>
      </div>
    </div>
  );
}
