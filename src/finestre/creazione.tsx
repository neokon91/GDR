/** @file Procedura guidata di creazione di un personaggio. */
import { Modal } from "obsidian";
import { render } from "preact";
import { nomeFile } from "../cuore/modello";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Linguette } from "../viste/linguette";
import { Tratti } from "./carattere";
import { PassoIdentita, PassoPunteggi } from "./creazione-passi";
import { useCreazione, type Passo, type Props } from "./creazione-stato";

/** Creazione guidata in più passaggi facoltativi. Con `nota` compila una nota esistente. */
export class FinestraCreazione extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota | null = null,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(this.nota ? `Creazione guidata di ${this.nota.nome}` : "Nuovo personaggio");
    render(
      <Creazione
        p={this.p}
        nota={this.nota}
        chiudi={() => this.close()}
        altro={() => (this.close(), new FinestraCreazione(this.p).open())}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Creazione(props: Props) {
  const s = useCreazione(props),
    { c, conSottoclasse, fai, mancanti, nome, nota, p, passo, setPasso, salva, sottoclasse, troppo } = s;
  const passi: { chiave: Passo; nome: string }[] = [
    { chiave: "chi", nome: "Chi è" },
    ...(c ? [{ chiave: "punteggi" as const, nome: "Caratteristiche" }] : []),
    { chiave: "carattere", nome: "Carattere" },
  ];
  const i = passi.findIndex((x) => x.chiave === passo),
    dopo = passi[i + 1];
  return (
    <div class="gdr gdr-creazione">
      <Linguette voci={passi} aperta={passo} apri={(k) => setPasso(k as Passo)} />
      {passo === "chi" && <PassoIdentita s={s} />}
      {passo === "punteggi" && c && <PassoPunteggi s={s} c={c} />}
      {passo === "carattere" && <Tratti p={p} genere={s.genere} tratti={s.tratti} cambia={s.setTratti} />}
      {(passo !== "chi" || (conSottoclasse && !sottoclasse)) && mancanti.length > 0 && (
        <p class="gdr-piano" aria-live="polite">
          Da scegliere: {mancanti.join(" e ")}. Modificabile in seguito nella scheda.
        </p>
      )}
      {!nomeFile(nome) && passo !== "chi" && (
        <p class="gdr-piano" aria-live="polite">
          Manca il nome del personaggio:{" "}
          <button class="gdr-piccolo" onClick={() => setPasso("chi")}>
            Indica il nome
          </button>
        </p>
      )}
      <div class="modal-button-container">
        {dopo && (
          <button class={nota ? "" : "mod-cta"} onClick={() => setPasso(dopo.chiave)}>
            Avanti: {dopo.nome}
          </button>
        )}
        {!nota && (
          <button disabled={salva || !nomeFile(nome) || troppo} onClick={() => void fai(true)}>
            Crea e aggiungi un altro
          </button>
        )}
        <button
          class={nota || !dopo ? "mod-cta" : ""}
          disabled={salva || !nomeFile(nome) || troppo}
          onClick={() => void fai()}
        >
          {nota ? "Salva nella scheda" : "Crea il personaggio"}
        </button>
      </div>
    </div>
  );
}
