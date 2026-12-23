import { Menu } from "obsidian";
import type { ComponentChildren } from "preact";
import type Nucleo from "../main";
import { segueIlMondo } from "../cuore/gioco";
import { cheCose, diBase, leggibile, riguarda, type Campo, type Tipo } from "../cuore/modello";
import { testo } from "../cuore/valori";
import type { Nota } from "../servizi/indice";
import { CampoNota } from "./campo";
import { Icona } from "./comuni";

const VUOTO: Record<Campo["tipo"], unknown> = {
  testo: "",
  numero: null,
  si_no: false,
  scelta: null,
  lista: [],
  coppie: {},
  voci: [],
};
type Azione = { titolo: string; icona: string; fai: () => void };

/**
 * I campi di una nota: quelli di base del suo genere, anche vuoti, e quelli già scritti. Gli altri stanno dietro
 * «Aggiungi». Un campo scritto resta in vista anche se il genere cambia: non si perde niente di nascosto.
 */
export function Campi({
  p,
  nota,
  tipo,
  altro = [],
  children,
}: {
  p: Nucleo;
  nota: Nota;
  tipo: Tipo;
  altro?: Azione[];
  children?: ComponentChildren;
}) {
  const { fm, file } = nota;
  const che = cheCose(tipo.campi, fm);
  const base = (c: Campo) => diBase(c, che);
  const suoi = tipo.campi.filter((c) => riguarda(c, che));
  const visti = tipo.campi.filter((c) => Object.hasOwn(fm, c.chiave) || base(c));
  const ordinati = [...visti.filter(base), ...visti.filter((c) => !base(c))];
  const assenti = suoi.filter((c) => !visti.includes(c));
  const scrivi = (c: Campo, v: unknown) =>
    void p.note.cambiaFm(file, (x) => {
      const prima = x[c.chiave];
      // Un campo di base vuoto si vede comunque: nella nota non serve.
      if (base(c) && !leggibile(c, v)) delete x[c.chiave];
      else x[c.chiave] = v;
      const m = p.config.modulo;
      if (m) segueIlMondo(x, m, tipo.id, c.chiave, prima);
    });
  const aggiungi = (e: MouseEvent) => {
    const m = new Menu();
    const parte = (titolo: string, campi: Campo[]) => {
      if (!campi.length) return;
      m.addSeparator();
      m.addItem((i) => i.setTitle(titolo).setIsLabel(true));
      for (const c of campi) m.addItem((i) => i.setTitle(c.etichetta).onClick(() => scrivi(c, VUOTO[c.tipo])));
    };
    const comuni = assenti.filter((c) => !c.per.length);
    parte(
      testo(fm.genere),
      assenti.filter((c) => c.per.length),
    );
    parte(
      tipo.nome,
      comuni.filter((c) => !c.segreto),
    );
    parte(
      "Solo per te",
      comuni.filter((c) => c.segreto),
    );
    if (altro.length) m.addSeparator();
    for (const a of altro) m.addItem((i) => i.setTitle(a.titolo).setIcon(a.icona).onClick(a.fai));
    m.showAtMouseEvent(e);
  };
  return (
    <>
      <dl class="gdr-campi">
        {ordinati.map((c) => (
          <div key={c.chiave}>
            <dt>
              {c.etichetta}
              {c.segreto && (
                <span class="gdr-segreto" title="Solo per te: non va nel sito dei giocatori">
                  <Icona nome="eye-off" />
                </span>
              )}
            </dt>
            <dd>
              <CampoNota campo={c} valore={fm[c.chiave]} scrivi={(v) => scrivi(c, v)} />
              {c.chiave === tipo.data && p.tempo.quanto(testo(fm[c.chiave])) && (
                <small>{p.tempo.quanto(testo(fm[c.chiave]))}</small>
              )}
              {c.chiave === "genere" && <small>{tipo.generi.find((g) => g.nome === fm.genere)?.descrizione}</small>}
              {!base(c) && !leggibile(c, fm[c.chiave]) && (
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`Togli ${c.etichetta}`}
                  onClick={() =>
                    void p.note.cambiaFm(file, (x) => {
                      delete x[c.chiave];
                    })
                  }
                >
                  <Icona nome="x" />
                </button>
              )}
            </dd>
          </div>
        ))}
        {children}
      </dl>
      {(assenti.length > 0 || altro.length > 0) && (
        <button class="gdr-lieve gdr-inizio" onClick={aggiungi}>
          <Icona nome="plus" /> Aggiungi
        </button>
      )}
    </>
  );
}
