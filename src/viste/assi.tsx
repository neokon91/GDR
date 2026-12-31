/** @file Selettori degli assi e profilo di una nota. */
import { useState } from "preact/hooks";
import { cheCose, perGenere, riguarda, type Campo, type Tipo } from "../cuore/modello";
import { testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, useNome } from "./comuni";
import { Confronto, Etichette } from "./profilo";

type Props = {
  campo: Campo;
  valore: unknown;
  scrivi: (v: unknown) => unknown;
  /** Il valore della nota con cui la si confronta. */
  altro?: unknown;
};
/**
 * Cinque gradini fra due poli, e sotto che cosa vuol dire quello scelto. Un clic sceglie, un altro sullo stesso toglie;
 * da tastiera si usano le frecce.
 */
export function Scala({ campo, valore, scrivi, altro }: Props) {
  const [nome, nascosto] = useNome(campo.etichetta);
  const ora = campo.opzioni.findIndex((o) => o.valore === testo(valore));
  const metti = (i: number) => {
    const o = campo.opzioni[i];
    if (o) scrivi(i === ora ? null : campo.asse ? Number(o.valore) : o.valore);
  };
  const frecce = (e: KeyboardEvent & { currentTarget: HTMLElement }) => {
    const passo = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const i = ora < 0 ? 2 : Math.min(4, Math.max(0, ora + passo));
    if (i !== ora) metti(i);
    (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div class="gdr-scala">
      {nascosto}
      <span class={`gdr-polo ${ora >= 0 && ora < 2 ? "gdr-verso-qui" : ""}`}>{campo.poli[0]}</span>
      <div role="radiogroup" {...nome} onKeyDown={frecce}>
        {campo.opzioni.map((o, i) => (
          <button
            key={o.valore}
            type="button"
            role="radio"
            aria-checked={i === ora}
            class={testo(altro) === o.valore ? "gdr-altrui" : ""}
            aria-label={`${i + 1}: ${o.nome}`}
            tabIndex={i === (ora < 0 ? 2 : ora) ? 0 : -1}
            onClick={() => metti(i)}
          />
        ))}
      </div>
      <span class={ora > 2 ? "gdr-verso-qui" : ""}>{campo.poli[1]}</span>
      <small>{campo.opzioni[ora]?.nome ?? ""}</small>
    </div>
  );
}

/** Gli assi di una nota. Leggendo si vedono quelli scelti; compilando tutti. Quelli vuoti si possono tirare a caso. */
export function Assi({ p, nota, tipo, tutti }: { p: Nucleo; nota: Nota; tipo: Tipo; tutti: boolean }) {
  const [aperti, setAperti] = useState(false);
  // Quello che si è appena scelto si vede subito, senza aspettare che Obsidian rilegga la nota.
  const [appena, setAppena] = useState<Dati>({}),
    [con, setCon] = useState<Nota | null>(null);
  const fm = { ...nota.fm, ...appena };
  const suoi = tipo.campi.filter((c) => c.asse && riguarda(c, cheCose(tipo.campi, fm)));
  const scelti = tipo.campi.filter((c) => c.asse && testo(fm[c.chiave]));
  const visti = tutti || aperti ? [...new Set([...suoi, ...scelti])] : scelti;
  const genere = testo(fm.genere);
  const vuoti = suoi.filter((c) => !scelti.includes(c));
  if (!suoi.length && !scelti.length) return null;
  const scrivi = (valori: Dati) => {
    setAppena({ ...appena, ...valori });
    void p.note.cambiaFm(nota.file, (x) => {
      for (const [k, v] of Object.entries(valori))
        if (v === null) delete x[k];
        else x[k] = v;
    });
  };
  if (!visti.length)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setAperti(true)}>
        <Icona nome="sliders-horizontal" /> Da 1 a 5: {suoi.map((c) => c.poli[1]!.toLowerCase()).join(", ")}
      </button>
    );
  return (
    <section class="gdr-tema gdr-assi">
      <h3>
        Profilo, da 1 a 5
        {vuoti.length > 0 && !tutti && (
          <button class="gdr-x clickable-icon" aria-label="Mostra tutti gli assi" onClick={() => setAperti(!aperti)}>
            <Icona nome={aperti ? "chevron-up" : "plus"} />
          </button>
        )}
        {vuoti.length > 0 && (tutti || aperti) && (
          <button
            class="gdr-x clickable-icon"
            aria-label="Genera quelli vuoti"
            onClick={() =>
              scrivi(
                p.qui.profilo(
                  vuoti.map((c) => c.chiave),
                  p.profili.attorno(nota),
                ),
              )
            }
          >
            <Icona nome="dices" />
          </button>
        )}
      </h3>
      <Etichette p={p} tipo={tipo} fm={fm} />
      <div class="gdr-elenco-assi">
        {visti.map((c) => (
          <Scala
            key={c.chiave}
            campo={perGenere(c, genere)}
            valore={fm[c.chiave]}
            altro={con?.fm[c.chiave]}
            scrivi={(v) => scrivi({ [c.chiave]: v })}
          />
        ))}
      </div>
      {tutti && <Confronto p={p} nota={nota} tipo={tipo} fm={fm} con={con} scegli={setCon} />}
    </section>
  );
}
