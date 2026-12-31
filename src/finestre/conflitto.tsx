// CONFLITTO: la nota e la sua copia, una accanto all'altra. Si prende dalla copia quello che serve, poi si scarta.
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { differenze } from "../cuore/differenze";
import { dividi, inFondo, leggiProprieta, soloIn, unisci } from "../cuore/integrita";
import { senzaLink } from "../cuore/modello";
import { pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Copia } from "../servizi/integrita";
import { useMondo } from "../viste/comuni";

export class FinestraConflitto extends Modal {
  constructor(
    private p: Nucleo,
    private c: Copia,
  ) {
    super(p.app);
  }
  onOpen() {
    this.setTitle(`Copia in conflitto: ${this.c.originale.basename}`);
    render(<Confronto p={this.p} c={this.c} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
type Lette = { qui: Dati; la: Dati; corpoQui: string; corpoLa: string };
const detto = (v: unknown): string =>
  !pieno(v)
    ? "—"
    : senzaLink(Array.isArray(v) ? v.map(detto).join(", ") : typeof v === "object" ? JSON.stringify(v) : testo(v));

function Confronto({ p, c, chiudi }: { p: Nucleo; c: Copia; chiudi: () => void }) {
  const giro = useMondo(p),
    [lette, setLette] = useState<Lette | null>(null);
  useEffect(() => {
    let vivo = true;
    void Promise.all([p.app.vault.read(c.originale), p.app.vault.read(c.copia)])
      .then(([a, b]) => {
        const corpo = (t: string) => dividi(t)?.corpo ?? t;
        if (vivo) setLette({ qui: leggiProprieta(a), la: leggiProprieta(b), corpoQui: corpo(a), corpoLa: corpo(b) });
      })
      .catch(() => vivo && chiudi());
    return () => {
      vivo = false;
    };
  }, [giro]);
  if (!lette) return null;
  const { qui, la, corpoQui, corpoLa } = lette;
  const campi = p.config.tipo(testo(qui.tipo))?.campi ?? [];
  const nome = (k: string) =>
    campi.find((x) => x.chiave === k)?.etichetta ?? p.config.modello.relazioni.find((r) => r.id === k)?.etichetta ?? k;
  const diverse = differenze(qui, la),
    righe = soloIn(corpoQui, corpoLa);
  const scrivi = (chiave: string, v: unknown) =>
    p.note.cambiaFm(c.originale, (fm) => {
      if (v === undefined) delete fm[chiave];
      else fm[chiave] = v;
    });
  const fine = async (fai: () => Promise<void>, detto: string) => {
    await fai();
    new Notice(detto);
    chiudi();
  };
  return (
    <div class="gdr gdr-crea">
      {!diverse.length && !righe.length && <p>La copia non contiene nulla che manchi alla nota: si può eliminare.</p>}
      {diverse.length > 0 && (
        <table class="gdr-conflitto">
          <thead>
            <tr>
              <th scope="col">Campo</th>
              <th scope="col">Nota</th>
              <th scope="col">Copia</th>
              <td />
            </tr>
          </thead>
          <tbody>
            {diverse.map(({ chiave, prima, dopo }) => {
              const insieme = Array.isArray(prima) && Array.isArray(dopo) ? unisci(prima, dopo) : undefined;
              return (
                <tr key={chiave}>
                  <th scope="row">{nome(chiave)}</th>
                  <td>{detto(prima)}</td>
                  <td>{detto(dopo)}</td>
                  <td>
                    <button class="gdr-piccolo" onClick={() => void scrivi(chiave, dopo)}>
                      Usa la copia
                    </button>
                    {insieme !== undefined && JSON.stringify(insieme) !== JSON.stringify(dopo) && (
                      <button class="gdr-piccolo" onClick={() => void scrivi(chiave, insieme)}>
                        Unisci
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {righe.length > 0 && (
        <section>
          <h3>Testo presente solo nella copia</h3>
          <blockquote>
            {righe.slice(0, 20).map((r, i) => (
              <p key={i}>{r}</p>
            ))}
            {righe.length > 20 && <p class="gdr-piano">Altre {righe.length - 20} righe.</p>}
          </blockquote>
          <button onClick={() => void p.note.cambiaTesto(c.originale.path, (t) => inFondo(t, righe))}>
            Aggiungi in fondo alla nota
          </button>
        </section>
      )}
      <div class="gdr-riga">
        <button class="mod-cta" onClick={() => void fine(() => p.integrita.scarta(c), "Copia spostata nel cestino.")}>
          Tieni la nota ed elimina la copia
        </button>
        <button
          onClick={() =>
            void fine(
              () => p.integrita.sostituisci(c),
              "La copia ha sostituito la nota. La versione precedente è in _gdr/copie/note.",
            )
          }
        >
          Tieni la copia al posto della nota
        </button>
      </div>
    </div>
  );
}
