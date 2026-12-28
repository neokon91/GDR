// VIAGGIO ED ESPLORAZIONE: un dado, e quello che succede lo dicono le note del posto in cui siete.
import type { IdTipo } from "../cuore/entita";
import { useState } from "preact/hooks";
import { consuma, DADI } from "../cuore/meccaniche";
import { dici } from "../cuore/meteo";
import { senzaLink } from "../cuore/modello";
import { evento, NOMI, pesca, type Evento } from "../cuore/viaggio";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { EsagoniQui } from "./esagoni";
import { ConLink, Icona, LinkNota, Sezione } from "./comuni";

/** `nota`: chi c'entra. `orologio`: se accettarlo fa avanzare qualcosa. `scorta`: se consuma qualcosa. */
type Succede = { d6?: number; che: Evento; testo: string; nota?: Nota; orologio?: Nota; scorta?: Nota };

function succede(p: Nucleo, che: Evento): Succede {
  const { qui } = p,
    posti = qui.giro(),
    m = p.config.modulo;
  const uno = (...n: IdTipo[]) => pesca(qui.intorno(...n));
  if (che === "incontro") {
    const nota = uno("creatura", "personaggio", "pericolo");
    if (nota) {
      const vuole = testo(nota.fm.vuole);
      const c =
        testo(nota.fm.comportamento) ||
        testo(nota.fm.innesco) ||
        (vuole && `vuole ${vuole}`) ||
        testo(nota.fm.in_breve);
      return { che, nota, testo: c };
    }
    return { che, testo: qui.genera(qui.generatori.find((g) => g.id === "incontro")!).campi.che! };
  }
  if (che === "fatica")
    return { che, testo: m?.regole.viaggio.fatica || "Fermatevi a riposare, o andate avanti stanchi." };
  if (che === "consumo") {
    const scorte = p.indice
      .gruppo()
      .flatMap((pg) => qui.verso(pg, "possiede"))
      .filter((n) => DADI.includes(testo(n.fm.scorta)));
    const nota = pesca(scorte);
    return nota
      ? { che, nota, scorta: nota, testo: `Tirate il dado della scorta: ${testo(nota.fm.scorta)}.` }
      : { che, testo: "Una torcia, l'acqua, la corda: qualcosa finisce o si rompe." };
  }
  if (che === "luogo") {
    const mosse = posti.flatMap((nota) => lista(nota.fm.mosse).map((x) => ({ nota, testo: testo(x) })));
    const scelta = pesca(mosse);
    if (scelta) return { che, ...scelta };
    for (const nota of posti)
      for (const k of ["indole", "clima", "stagioni", "di_notte"])
        if (testo(nota.fm[k])) return { che, nota, testo: testo(nota.fm[k]) };
    const fuori = p.meteo.di();
    if (fuori && !p.meteo.alChiuso()) return { che, testo: [`${dici(fuori)}.`, ...p.meteo.comporta(fuori)].join(" ") };
    return { che, testo: "Il tempo cambia, la luce cala, una via si chiude." };
  }
  if (che === "traccia") {
    const presagio = pesca(qui.presagi());
    if (presagio) return { che, nota: presagio.nota, orologio: presagio.nota, testo: presagio.segno };
    const nota = pesca(qui.intorno("creatura", "pericolo", "personaggio").filter((n) => testo(n.fm.segni)));
    if (nota) return { che, nota, testo: testo(nota.fm.segni) };
    const indizio = pesca(qui.intorno("indizio").filter((n) => n.fm.svelato !== true));
    if (indizio) return { che, nota: indizio, testo: testo(indizio.fm.in_breve) || testo(indizio.fm.contenuto) };
    return { che, testo: "Orme fresche, fumo lontano, un segno inciso: qualcuno è passato di qui." };
  }
  return { che, testo: "La strada è buona: guadagnate tempo, trovate un riparo o vedete per primi." };
}

/** Le CD del terreno, se il gioco le ha. */
export function Terreno({ p, qui }: { p: Nucleo; qui: string }) {
  const t = p.config.modulo?.regole.viaggio.terreni[qui];
  if (!t?.passo) return null;
  const cd = (["foraggiare", "orientarsi", "cercare"] as const).filter((k) => t[k] !== undefined);
  return (
    <small class="gdr-piano">
      {qui.charAt(0).toUpperCase() + qui.slice(1)}, passo {t.passo}
      {cd.length > 0 && `. CD per ${cd.map((k) => `${k} ${t[k]}`).join(", ")}`}.
    </small>
  );
}

/** Che tempo fa qui, che cosa comporta, e che cosa porta domani. */
function CheTempoFa({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const oggi = p.meteo.di();
  if (!oggi) return null;
  return (
    <div>
      <div class="gdr-riga">
        <span>
          <Icona nome="cloud-sun" /> {p.meteo.alChiuso() ? `Fuori: ${dici(oggi).toLowerCase()}` : dici(oggi)}
        </span>
        <button class="gdr-x clickable-icon" aria-label="Cambia il meteo di oggi" onClick={() => void p.meteo.cambia()}>
          <Icona nome="dices" />
        </button>
        <small class="gdr-piano">domani: {p.meteo.detto(1).toLowerCase()}</small>
        {prendi && (
          <button class="gdr-lieve gdr-piccolo" onClick={() => prendi(`${dici(oggi)}.`)}>
            Aggiungi agli appunti
          </button>
        )}
      </div>
      {p.meteo.comporta(oggi).map((x) => (
        <p key={x} class="gdr-piano">
          {x}
        </p>
      ))}
    </div>
  );
}

const ultimo: { s: Succede | null } = { s: null };
export function Viaggio({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const [s, setS] = useState(ultimo.s);
  const posti = p.qui.giro(),
    luogo = posti[0];
  const metti = (x: Succede | null) => setS((ultimo.s = x));
  // Quello che esce si legge qui sotto: un avviso in più lo direbbe due volte.
  const tira = () => {
    const d6 = 1 + Math.floor(Math.random() * 6);
    metti({ ...succede(p, evento(d6)), d6 });
  };
  const annota = (x: Succede) =>
    prendi?.(`${NOMI[x.che]}${x.nota ? ` ([[${x.nota.nome}]])` : ""}: ${x.testo.replace(/\.$/, "")}.`);
  return (
    <Sezione p={p} titolo="Viaggio ed esplorazione">
      <div class="gdr-riga">
        {luogo ? (
          <span>
            Siete a <LinkNota p={p} nota={luogo} />
          </span>
        ) : (
          <span class="gdr-piano">Posizione del gruppo non indicata.</span>
        )}
        {p.indice.gruppo().length > 0 && (
          <button
            class="gdr-lieve gdr-piccolo"
            onClick={() => p.qui.spostatevi((n) => prendi?.(`Vi spostate: [[${n.nome}]]`))}
          >
            <Icona nome="map-pin" /> {luogo ? "Sposta il gruppo" : "Imposta la posizione"}
          </button>
        )}
        <button class="gdr-piccolo" onClick={tira}>
          <Icona nome="dices" /> Tira un evento
        </button>
      </div>
      {s && (
        <div class="gdr-generato">
          <p>
            <b>{NOMI[s.che]}.</b> <small class="gdr-piano">{s.d6} su 1d6</small>{" "}
            {s.nota && <LinkNota p={p} nota={s.nota} />} <ConLink p={p} testo={s.testo} da={s.nota?.file.path ?? ""} />
          </p>
          <div class="gdr-riga">
            {s.orologio && (
              <button
                class="gdr-piccolo"
                onClick={() => {
                  void p.tempo.muovi(s.orologio!, 1);
                  annota(s);
                  metti(null);
                }}
              >
                <Icona nome="clock" /> Avanza l'orologio
              </button>
            )}
            {s.scorta && (
              <button
                class="gdr-piccolo"
                onClick={() => {
                  const n = s.scorta!,
                    ora = testo(n.fm.scorta);
                  p.dadi.giudica(`1${ora}`, `${n.nome}, scorta`, (x) => {
                    const dopo = consuma(ora, x);
                    if (dopo !== ora) void p.note.cambiaFm(n.file, (fm) => void (fm.scorta = dopo));
                    return dopo === ora ? "basta ancora" : `cala a ${dopo}`;
                  });
                  metti(null);
                }}
              >
                <Icona nome="dices" /> Tira la scorta
              </button>
            )}
            {prendi && (
              <button class="gdr-piccolo" onClick={() => annota(s)}>
                Aggiungi agli appunti
              </button>
            )}
            <button class="gdr-lieve gdr-piccolo" onClick={() => metti(null)}>
              Niente
            </button>
          </div>
        </div>
      )}
      <EsagoniQui p={p} {...(prendi && { prendi })} />
      <CheTempoFa p={p} prendi={prendi} />
      {/* Con gli esagoni il terreno è quello su cui si cammina, e sta accanto alla mappa. */}
      {!p.esagoni.attiva() && <Terreno p={p} qui={posti.map((n) => testo(n.fm.terreno)).find(Boolean) ?? ""} />}
    </Sezione>
  );
}

/** Quello che un posto sa fare da sé: una mossa a caso, o quella che serve. */
export function MosseDelPosto({ p, prendi }: { p: Nucleo; prendi?: (t: string) => void }) {
  const posti = p.qui.giro().filter((n) => lista(n.fm.mosse).length || testo(n.fm.indole));
  if (!posti.length) return null;
  return (
    <Sezione p={p} titolo="Il posto">
      {posti.slice(0, 3).map((n) => (
        <div key={n.file.path}>
          <LinkNota p={p} nota={n} /> {testo(n.fm.indole) && <small>tende a {senzaLink(testo(n.fm.indole))}</small>}
          <div class="gdr-riga">
            {lista(n.fm.mosse)
              .map(testo)
              .filter(Boolean)
              .map((x) => (
                <button key={x} class="gdr-piccolo" onClick={() => prendi?.(`[[${n.nome}]]: ${x}`)}>
                  {senzaLink(x)}
                </button>
              ))}
          </div>
        </div>
      ))}
    </Sezione>
  );
}
