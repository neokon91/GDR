/** @file Procedura guidata per il passaggio di livello. */
import { Modal } from "obsidian";
import { render } from "preact";
import { useState } from "preact/hooks";
import { tira } from "../cuore/dadi";
import { conSegno } from "../cuore/giocante";
import {
  aumentiFra,
  classeDi,
  dadoDi,
  finoA,
  lancia,
  pfMedi,
  privilegiFra,
  sali,
  sottoclassi,
  type Aumento,
  type Lancia,
} from "../cuore/progressione";
import { numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import { armatureSue } from "../servizi/equipaggiamento";
import type { Nota } from "../servizi/indice";
import { intero, pulito, SceltaAumento } from "../viste/aumento";
import { Icona, Md } from "../viste/comuni";

/** Se di questo personaggio si sa abbastanza per dire che cosa cambia: una classe del catalogo e un livello. */
export function puoGuidare(p: Nucleo, n: Nota): boolean {
  const g = p.qui.numeri(n);
  return (
    !!p.config.modulo?.regole.livelli &&
    n.fm.genere === "giocante" &&
    numero(g.livello) !== undefined &&
    !!classeDi(p.contenuti.voci(), testo(g.classe))
  );
}
/** Sale di livello uno alla volta: chi non si può guidare prende solo il numero. */
export async function salgono(p: Nucleo, chi: { n: Nota; a: number }[]) {
  const soli = chi.filter((x) => !puoGuidare(p, x.n));
  if (soli.length)
    await p.annulla.insieme(async () => {
      for (const { n, a } of soli) await p.agganci.aMano(n, "livello", a);
    });
  const coda = chi.filter((x) => puoGuidare(p, x.n)),
    prossimo = () => {
      const x = coda.shift();
      if (x) new FinestraLivello(p, x.n, x.a, prossimo, coda.length).open();
    };
  prossimo();
}

/** Salire di livello: che cosa si guadagna, che cosa si sceglie, e i numeri che cambiano. */
export class FinestraLivello extends Modal {
  private fatto = false;
  constructor(
    private p: Nucleo,
    private nota: Nota,
    private a: number,
    private poi: () => void = () => {},
    private restano = 0,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(`${this.nota.nome}: ${this.a}º livello`);
    render(
      <Livello
        p={this.p}
        nota={this.nota}
        a={this.a}
        restano={this.restano}
        chiudi={() => {
          this.fatto = true;
          this.close();
        }}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
    // Chi chiude senza confermare ferma anche gli altri.
    if (this.fatto) window.setTimeout(this.poi, 200);
  }
}
const quanti = (l: Lancia | null) =>
  l?.slot
    .map((n, i) => (n ? `${i + 1}º: ${n}` : ""))
    .filter(Boolean)
    .join(", ") ?? "";
type Props = { p: Nucleo; nota: Nota; a: number; restano: number; chiudi: () => void };
function Livello({ p, nota, a, restano, chiudi }: Props) {
  const m = p.config.modulo!,
    r = m.regole,
    voci = [...p.contenuti.voci(), ...armatureSue(p, nota)],
    [prima] = useState(() => p.qui.numeri(nota)),
    da = numero(prima.livello) ?? a - 1,
    nome = testo(prima.classe),
    classe = classeDi(voci, nome),
    dado = dadoDi(r, nome, classe) ?? 8,
    in_piu =
      Object.entries(r.creazione?.pf_in_piu ?? {}).find(([k]) =>
        testo(prima.creatura).toLowerCase().includes(k),
      )?.[1] ?? 0,
    media = pfMedi(dado, prima.costituzione, in_piu) * (a - da),
    livelli = aumentiFra(r, classe, da, a),
    sotto = sottoclassi(voci, nome),
    chiede = !testo(prima.sottoclasse) && a >= (r.livelli?.sottoclasse || 99);
  const [pf, setPf] = useState(String(media)),
    [scelte, setScelte] = useState<Record<number, Aumento>>({}),
    [sottoclasse, setSottoclasse] = useState(""),
    [salva, setSalva] = useState(false);
  const di = (l: number): Aumento => scelte[l] ?? { dove: [], talento: "" },
    sua = sotto.find((v) => v.nome === (testo(prima.sottoclasse) || sottoclasse)) ?? null,
    nuovi = [
      ...privilegiFra(classe, da, a),
      // Chi la sceglie adesso prende anche quelli dei livelli già passati.
      ...privilegiFra(sua, testo(prima.sottoclasse) ? da : 0, a),
    ]
      .filter((x) => !/^(?:Aumento|Incremento) de|^Sottoclasse|^Privilegi[o]? della sottoclasse/i.test(x.nome))
      .sort((x, y) => x.livello - y.livello),
    ora = lancia(r, voci, nome, da),
    dopo = lancia(r, voci, nome, a);
  const mancano = [
    ...livelli.filter((l) => !intero(scelte[l])).map((l) => `l'aumento del ${l}º livello`),
    ...(chiede && !sottoclasse ? ["la sottoclasse"] : []),
  ];
  const valori = () =>
    sali(r, voci, prima, {
      a,
      pf: Math.max(0, Math.trunc(Number(pf)) || 0),
      aumenti: livelli.map((l) => pulito(di(l))),
      sottoclasse,
    });
  const v = valori();
  const fai = async () => {
    setSalva(true);
    await p.annulla.insieme(async () => void (await p.agganci.tutti(nota, valori())));
    chiudi();
  };
  return (
    <div class="gdr gdr-creazione gdr-sale">
      <div class="gdr-riga">
        <label>
          Punti ferita in più{" "}
          <input class="gdr-numerino" type="number" min={0} value={pf} onInput={(e) => setPf(e.currentTarget.value)} />
        </label>
        <button class="gdr-piccolo" onClick={() => setPf(String(media))}>
          Media ({media})
        </button>
        <button
          class="gdr-piccolo"
          onClick={() => {
            const piu = media / (a - da) - (dado / 2 + 1);
            let tot = 0;
            for (let i = da; i < a; i++) tot += Math.max(1, (tira(`1d${dado}`)?.totale ?? 1) + piu);
            setPf(String(tot));
          }}
        >
          <Icona nome="dices" /> Tira {a - da > 1 ? a - da : 1}d{dado}
        </button>
      </div>
      {chiede &&
        (sotto.length ? (
          <label class="gdr-riga">
            <b>Sottoclasse</b>
            <select class="dropdown" value={sottoclasse} onChange={(e) => setSottoclasse(e.currentTarget.value)}>
              <option value="">scegli…</option>
              {sotto.map((x) => (
                <option key={x.id} value={x.nome}>
                  {x.nome}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label class="gdr-riga">
            <b>Sottoclasse</b>
            <input type="text" value={sottoclasse} onInput={(e) => setSottoclasse(e.currentTarget.value)} />
          </label>
        ))}
      {r.creazione &&
        livelli.map((l) => (
          <SceltaAumento
            key={l}
            p={p}
            c={r.creazione!}
            livello={l}
            dono={l === r.livelli?.dono}
            valore={di(l)}
            cambia={(x) => setScelte({ ...scelte, [l]: x })}
          />
        ))}
      {nuovi.length > 0 && (
        <section>
          <h3>Nuovi privilegi</h3>
          {nuovi.map((x) => (
            <details key={x.livello + x.nome}>
              <summary>{x.nome}</summary>
              <Md p={p} testo={x.testo} path={nota.file.path} />
            </details>
          ))}
        </section>
      )}
      {dopo && (
        <section>
          <h3>Incantesimi</h3>
          <p>
            Slot {quanti(dopo)}
            {quanti(ora) !== quanti(dopo) && ora && <small class="gdr-piano"> (prima {quanti(ora)})</small>}
          </p>
          <p>
            {dopo.trucchetti > 0 && `Trucchetti: ${dopo.trucchetti}. `}
            Preparati: {dopo.preparati}, fino al {finoA(dopo)}º livello.{" "}
            <small class="gdr-piano">Si scelgono nella scheda, linguetta «Statistiche».</small>
          </p>
        </section>
      )}
      <p class="gdr-riepilogo-livello">
        <span>PF massimi {testo(v.pf_max ?? prima.pf_max) || "—"}</span>
        {v.ca !== undefined && <span>CA {testo(v.ca)}</span>}
        {v.bc !== undefined && <span>Competenza {conSegno(numero(v.bc)!)}</span>}
      </p>
      {mancano.length > 0 && (
        <p class="gdr-piano" aria-live="polite">
          Da scegliere: {mancano.join(" e ")}.
        </p>
      )}
      <div class="modal-button-container">
        {restano > 0 && <small class="gdr-piano">Poi {restano === 1 ? "un altro" : `altri ${restano}`}</small>}
        <button
          disabled={salva}
          onClick={() => {
            setSalva(true);
            void p.annulla.insieme(async () => void (await p.agganci.aMano(nota, "livello", a))).then(chiudi);
          }}
        >
          Cambia solo il livello
        </button>
        <button class="mod-cta" disabled={salva || mancano.length > 0} onClick={() => void fai()}>
          Conferma il {a}º livello
        </button>
      </div>
    </div>
  );
}
