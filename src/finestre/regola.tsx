/** @file Finestra di definizione di una regola aggiuntiva. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import type { BozzaAggiunta } from "../cuore/aggiunte";
import type Nucleo from "../main";

/** Una regola del vostro tavolo: qualcosa che sale o si spende, e che cosa succede a certe soglie. */
export class FinestraRegola extends Modal {
  constructor(
    private p: Nucleo,
    private fatto: (id: string) => void,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Nuova regola");
    render(
      <Regola
        crea={async (b) => {
          const id = await this.p.config.nuovaAggiunta(b);
          this.close();
          this.fatto(id);
        }}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
  }
}

function Regola({ crea }: { crea: (b: BozzaAggiunta) => Promise<void> }) {
  const [b, setB] = useState<BozzaAggiunta>({ nome: "", del: "giocante", massimo: "", scende: false, soglie: "" }),
    [via, setVia] = useState(false);
  return (
    <form
      class="gdr gdr-avvio"
      onSubmit={(e) => {
        e.preventDefault();
        if (!b.nome.trim() || via) return;
        setVia(true);
        void crea(b).finally(() => setVia(false));
      }}
    >
      <label htmlFor="gdr-regola-nome">
        <b>Valore da registrare</b>
        <input
          id="gdr-regola-nome"
          type="text"
          placeholder="Es. Paura, Fortuna, Sospetto delle guardie"
          value={b.nome}
          onInput={(e) => setB({ ...b, nome: e.currentTarget.value })}
        />
      </label>
      <label htmlFor="gdr-regola-del">
        <b>Di chi è</b>
        <select
          id="gdr-regola-del"
          class="dropdown"
          value={b.del}
          onChange={(e) => setB({ ...b, del: e.currentTarget.value as BozzaAggiunta["del"] })}
        >
          <option value="giocante">Di ogni personaggio</option>
          <option value="gruppo">Di tutto il gruppo</option>
        </select>
      </label>
      <label htmlFor="gdr-regola-massimo">
        <b>Massimo</b>
        <input
          id="gdr-regola-massimo"
          type="text"
          inputMode="numeric"
          placeholder="5"
          value={b.massimo}
          onInput={(e) => setB({ ...b, massimo: e.currentTarget.value })}
        />
      </label>
      <label class="gdr-spunta" htmlFor="gdr-regola-scende">
        <input
          id="gdr-regola-scende"
          type="checkbox"
          checked={b.scende}
          onChange={(e) => setB({ ...b, scende: e.currentTarget.checked })}
        />
        <span>Comincia piena e si consuma</span>
      </label>
      <label htmlFor="gdr-regola-soglie">
        <b>Effetti</b>
        <textarea
          id="gdr-regola-soglie"
          rows={3}
          placeholder={"3: gli tremano le mani\n5: scappa"}
          value={b.soglie}
          onInput={(e) => setB({ ...b, soglie: e.currentTarget.value })}
        />
        <small class="gdr-piano">Una riga per soglia: numero ed effetto. Facoltativo.</small>
      </label>
      <button type="submit" class="mod-cta" disabled={!b.nome.trim() || via}>
        Crea la regola
      </button>
    </form>
  );
}
