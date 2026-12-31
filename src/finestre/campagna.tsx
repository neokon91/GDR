/** @file Finestra di creazione di una campagna. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { nomeFile } from "../cuore/modello";
import type Nucleo from "../main";

/** Una campagna nuova: nome, frase, che giorno è. La prima volta si chiede anche di chi è quello che si è già giocato. */
export class FinestraCampagna extends Modal {
  constructor(
    private p: Nucleo,
    private nome = "",
    private frase = "",
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Nuova campagna");
    render(<Nuova p={this.p} nome={this.nome} frase={this.frase} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Nuova({ p, nome, frase, chiudi }: { p: Nucleo; nome: string; frase: string; chiudi: () => void }) {
  const [n, setN] = useState(nome),
    [f, setF] = useState(frase),
    [oggi, setOggi] = useState(p.dati.oggi),
    [altra, setAltra] = useState(false),
    [prima, setPrima] = useState(""),
    [via, setVia] = useState(false);
  const esiste = p.campagne.attiva() !== null;
  const gia = esiste ? [] : p.campagne.daAssegnare();
  const sessioni = gia.filter((x) => x.tipo === "sessione").length;
  const conData = esiste || altra;
  const male = conData && oggi.trim() !== "" && !p.tempo.riconosce(oggi);
  const uguali = altra && nomeFile(prima).toLowerCase() === nomeFile(n).toLowerCase();
  const pronta = !!nomeFile(n) && !male && (!altra || !!nomeFile(prima)) && !uguali && !via;
  const vai = async (e: Event) => {
    e.preventDefault();
    if (!pronta) return;
    setVia(true);
    const file = await p.campagne.nuova({
      nome: n,
      frase: f.trim(),
      oggi: conData ? oggi.trim() : "",
      prima: altra ? prima : "",
    });
    chiudi();
    if (file) await p.note.apri(file);
  };
  return (
    <form class="gdr gdr-crea" onSubmit={(e) => void vai(e)}>
      <p class="gdr-piano">
        Il mondo è condiviso. Ogni campagna ha il proprio gruppo, le proprie sessioni, una data e le informazioni note
        ai giocatori.
      </p>
      <label>
        <b>Nome</b>
        <input type="text" value={n} onInput={(e) => setN(e.currentTarget.value)} />
      </label>
      <label>
        <b>In una frase</b>
        <input type="text" placeholder="Facoltativa" value={f} onInput={(e) => setF(e.currentTarget.value)} />
      </label>
      {gia.length > 0 && (
        <fieldset>
          <legend>
            <b>
              {sessioni
                ? `Sessioni già giocate: ${sessioni}. Indicare la campagna a cui appartengono.`
                : "Sono presenti un gruppo o missioni. Indicare la campagna a cui appartengono."}
            </b>
          </legend>
          <label>
            <input type="radio" name="gdr-di-chi" checked={!altra} onChange={() => setAltra(false)} /> Di questa
          </label>
          <label>
            <input type="radio" name="gdr-di-chi" checked={altra} onChange={() => setAltra(true)} /> Di un'altra
          </label>
          {altra && (
            <input
              type="text"
              aria-label="Nome della campagna già in corso"
              placeholder="Nome della campagna in corso"
              value={prima}
              onInput={(e) => setPrima(e.currentTarget.value)}
            />
          )}
          {uguali && <p class="gdr-errore">Le due campagne hanno lo stesso nome.</p>}
        </fieldset>
      )}
      {conData && (
        <label>
          <b>Data di inizio</b>
          <input
            type="text"
            placeholder={p.tempo.esempio()}
            value={oggi}
            aria-invalid={male}
            onInput={(e) => setOggi(e.currentTarget.value)}
          />
          {male && <span class="gdr-errore">Data non valida per questo calendario.</span>}
        </label>
      )}
      <button type="submit" class="mod-cta" disabled={!pronta}>
        Crea la campagna
      </button>
    </form>
  );
}
