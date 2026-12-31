// DICERIA: la voce che porta a una missione, da correggere prima di metterla in giro, e chi la racconta.
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "../viste/comuni";

export class FinestraDiceria extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Diceria su «${this.nota.nome}»`);
    render(<Diceria p={this.p} nota={this.nota} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Diceria({ p, nota, chiudi }: { p: Nucleo; nota: Nota; chiudi: () => void }) {
  const [voci] = useState(() => p.dicerie.voci(nota)),
    [bocche] = useState(() => p.dicerie.bocche(nota)),
    a = (n: number) => Math.floor(Math.random() * n);
  const [quale, setQuale] = useState(() => a(voci.length)),
    [che, setChe] = useState(voci[quale] ?? ""),
    [chi, setChi] = useState(() => bocche[a(bocche.length)]?.file.path ?? "");
  const altra = () => {
    const i = (quale + 1) % voci.length;
    setQuale(i);
    setChe(voci[i]!);
  };
  return (
    <form
      class="gdr gdr-crea"
      onSubmit={(e) => {
        e.preventDefault();
        chiudi();
        void p.dicerie.crea(nota, che, bocche.find((n) => n.file.path === chi) ?? null);
      }}
    >
      <label>
        Che cosa si dice
        <textarea class="gdr-incolla" rows={3} value={che} onInput={(e) => setChe(e.currentTarget.value)} />
      </label>
      {voci.length > 1 && (
        <button type="button" class="gdr-lieve gdr-piccolo" onClick={altra}>
          <Icona nome="refresh-cw" /> Un'altra
        </button>
      )}
      <label>
        Chi la racconta
        <select class="dropdown" value={chi} onChange={(e) => setChi(e.currentTarget.value)}>
          <option value="">nessuno in particolare</option>
          {bocche.map((n) => (
            <option key={n.file.path} value={n.file.path}>
              {n.nome}
            </option>
          ))}
        </select>
      </label>
      <p class="gdr-piano">
        Diventa un indizio collegato alla missione, proposto durante la preparazione e quando il gruppo è nei dintorni.
      </p>
      <button class="mod-cta" type="submit" disabled={!che.trim()}>
        Crea la diceria
      </button>
    </form>
  );
}
