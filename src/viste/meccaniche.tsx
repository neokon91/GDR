/** @file Pannelli delle meccaniche opzionali. */
import type { ChiaveCampo } from "../cuore/entita";
import type { ComponentChildren, FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import {
  caselle,
  conclude,
  consuma,
  DADI,
  ESAURITO,
  gradino,
  leggiRighe,
  perTappa,
  pesoAtteggiamento,
  PIENO,
  reazione,
  ricorda,
  soglia,
  sposta,
  teoria,
  type Posizione,
} from "../cuore/meccaniche";
import { cheCose, riguarda, type Campo, type Tipo } from "../cuore/modello";
import { lista, numero, testo, type Dati } from "../cuore/valori";
import { conMigliaia, leggiMovimento } from "../cuore/cassa";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Schema } from "./schema";
import { PannelloAvventura } from "./avventura";
import { CampoNota } from "./campo";
import { BancoVendita } from "./bottega";
import { Spartisci } from "./bottino";
import { RegoleAlTavolo, Tracce } from "./aggiunte";
import { CassaDelGruppo } from "./cassa";
import { Conseguenze } from "./conseguenze";
import { Diramazioni } from "./diramazioni";
import { Cariche } from "./cariche";
import { Famiglia } from "./famiglia";
import { Carattere, PannelloTrattativa, Pensa, Reputazione } from "./incontro";
import { PannelloCampagna } from "./campagna";
import { Icona, LinkNota, prontoDentro, Segreto } from "./comuni";
import { Percorso } from "./percorso";
import { Righe } from "./righe";

type Props = { p: Nucleo; nota: Nota; tipo: Tipo };
const segno = (n: number) => (n > 0 ? `+${n}` : n < 0 ? String(n) : "");
const limita = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** I campi di un pannello che riguardano questa nota, per chiave. */
function suoi<K extends ChiaveCampo>({ nota, tipo }: Props, ...chiavi: K[]): Partial<Record<K, Campo>> {
  const che = cheCose(tipo.campi, nota.fm);
  return Object.fromEntries(
    chiavi.map((k) => [
      k,
      tipo.campi.find((c) => c.chiave === k && (riguarda(c, che) || testo(nota.fm[k]) || Array.isArray(nota.fm[k]))),
    ]),
  ) as Partial<Record<K, Campo>>;
}
const cambia = (p: Nucleo, nota: Nota, fn: (fm: Dati) => void) => void p.note.cambiaFm(nota.file, fn);

/** Finché è vuoto è solo il suo nome, come i campi: una meccanica che non si usa non occupa la scheda. */
function Pannello(props: { titolo: string; segreto?: boolean; vuoto?: boolean; children: ComponentChildren }) {
  const { titolo, segreto, vuoto, children } = props;
  const [aperto, setAperto] = useState(false);
  if (vuoto && !aperto)
    return (
      <p class="gdr-manca">
        <span>Attiva</span>
        <span>
          <button class="gdr-lieve gdr-vuoto" onClick={() => setAperto(true)}>
            {titolo}
          </button>
        </span>
      </p>
    );
  return (
    <section class="gdr-meccanica" ref={aperto ? prontoDentro : null}>
      <h3>
        {titolo} {segreto && <Segreto />}
      </h3>
      {children}
    </section>
  );
}
function Conta(props: { nome: string; ora: number; max?: number; metti: (n: number) => void }) {
  const { nome, ora, max = 99, metti } = props;
  return (
    <span class="gdr-passo">
      <button
        class="gdr-x clickable-icon"
        aria-label={`${nome}: meno`}
        disabled={ora <= 0}
        onClick={() => metti(ora - 1)}
      >
        <Icona nome="minus" />
      </button>
      <b>{ora}</b>
      <button
        class="gdr-x clickable-icon"
        aria-label={`${nome}: più`}
        disabled={ora >= max}
        onClick={() => metti(ora + 1)}
      >
        <Icona nome="plus" />
      </button>
    </span>
  );
}

/** I due tiri di un incontro: come reagisce, e se regge. Servono anche sopra la mappa. */
export function TiriIncontro({ p, nota }: { p: Nucleo; nota: Nota }) {
  const pensa = p.reputazione.di(nota),
    peso = pesoAtteggiamento(pensa.valore),
    regge = numero(nota.fm.saldezza);
  return (
    <>
      <button
        class="gdr-piccolo"
        onClick={() => p.dadi.giudica(`2d6${segno(peso)}`, `${nota.nome}, reazione`, reazione)}
      >
        <Icona nome="dices" /> Reazione <small>2d6{segno(peso)}</small>
      </button>
      {regge !== undefined && (
        <button
          class="gdr-piccolo"
          onClick={() =>
            p.dadi.giudica("2d6", `${nota.nome}, morale`, (n) => (n <= regge ? "resiste" : "fugge o si arrende"))
          }
        >
          <Icona nome="shield" /> Morale <small>{regge}</small>
        </button>
      )}
    </>
  );
}
function Incontro(props: Props) {
  const { p, nota } = props,
    { saldezza } = suoi(props, "saldezza");
  if (!saldezza) return null;
  return (
    <Pannello titolo="Incontro">
      {!testo(nota.fm.verso_di_voi) && <Pensa p={p} nota={nota} />}
      <div class="gdr-riga">
        <TiriIncontro p={p} nota={nota} />
        <label class="gdr-riga gdr-corto">
          Morale, da 2 a 12
          <CampoNota
            p={p}
            campo={saldezza}
            valore={nota.fm.saldezza}
            scrivi={(v) => {
              const n = numero(v);
              void p.note.scriviCampo(nota, saldezza, n === undefined ? null : limita(Math.round(n), 2, 12));
            }}
          />
        </label>
      </div>
      <p class="gdr-piano">
        Prova di morale alla prima perdita e a gruppo dimezzato: con un risultato superiore al valore, il gruppo cede.
      </p>
    </Pannello>
  );
}

function Influenza(props: Props) {
  const { p, nota } = props,
    { confidenza, favori } = suoi(props, "confidenza", "favori");
  if (!confidenza || !favori) return null;
  const ora = numero(nota.fm.confidenza) ?? 0,
    soglie = leggiRighe(nota.fm.favori).flatMap((r) => soglia(r.testo) ?? []);
  const prossima = soglie.map((s) => s.punti).filter((n) => n > ora);
  return (
    <Pannello titolo="Fiducia nel gruppo" segreto vuoto={!ora && !leggiRighe(nota.fm.favori).length}>
      <div class="gdr-riga">
        <Conta nome="Fiducia" ora={ora} metti={(n) => void p.note.scriviCampo(nota, confidenza, n || null)} />
        {prossima.length > 0 && <small>prossimo favore a {Math.min(...prossima)}</small>}
      </div>
      <Righe
        p={p}
        nota={nota}
        campo={favori}
        fatta={(r) => (soglia(r.testo)?.punti ?? Infinity) <= ora}
        coda={(r) => !soglia(r.testo) && <small class="gdr-errore">manca il punteggio, es. «3: …»</small>}
      />
    </Pannello>
  );
}

const posizione = (fm: Dati): Posizione | null => {
  const influenza = numero(fm.influenza);
  return influenza ? { influenza, tenuta: fm.tenuta === "debole" ? "debole" : "salda" } : null;
};
function PosizioneFazione({ p, nota, tipo }: Props) {
  const io = posizione(nota.fm),
    asse = tipo.campi.find((c) => c.chiave === "influenza"),
    storico = tipo.campi.find((c) => c.chiave === "storico"),
    passato = leggiRighe(nota.fm.storico);
  if (!asse) return null;
  const muovi = (verso: 1 | -1) =>
    cambia(p, nota, (fm) => {
      const prima: Posizione = posizione(fm) ?? { influenza: 3, tenuta: "salda" },
        dopo = sposta(prima, verso);
      if (JSON.stringify(prima) !== JSON.stringify(dopo))
        ricorda(
          fm,
          p.tempo.adesso(),
          `${verso > 0 ? "guadagna" : "perde"} terreno, ${asse.opzioni[dopo.influenza - 1]?.nome}, posizione ${dopo.tenuta}`,
        );
      fm.influenza = dopo.influenza;
      fm.tenuta = dopo.tenuta;
    });
  const altre = p.indice
    .legami(nota)
    .filter((l) => !l.finito && l.altra?.tipo === "fazione" && ["nemico_di", "alleato_di"].includes(l.relazione.id))
    .flatMap((l) => {
      const sua = l.altra && posizione(l.altra.fm);
      return sua && l.altra ? [{ nota: l.altra, come: l.etichetta, sua }] : [];
    });
  const confronto = (x: Posizione) => {
    const d = x.influenza - io!.influenza;
    return d ? `più ${d > 0 ? "potente" : "debole"} di ${Math.abs(d)}` : "alla pari";
  };
  return (
    <Pannello titolo="Potere della fazione" segreto vuoto={!io && !passato.length}>
      {io ? (
        <p>
          <b>{asse.opzioni[io.influenza - 1]?.nome}</b>, posizione {io.tenuta}
        </p>
      ) : (
        <p class="gdr-piano">Indicare l'influenza tra gli assi, oppure usare questo valore iniziale.</p>
      )}
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={() => muovi(1)}>
          <Icona nome="trending-up" /> Guadagna terreno
        </button>
        <button class="gdr-piccolo" onClick={() => muovi(-1)}>
          <Icona nome="trending-down" /> Perde terreno
        </button>
      </div>
      {io && altre.length > 0 && (
        <ul class="gdr-confronto">
          {altre.map((x) => (
            <li key={x.nota.file.path}>
              <LinkNota p={p} nota={x.nota} da={nota.file.path} />{" "}
              <small>
                {x.come.toLowerCase()} · {confronto(x.sua)}, posizione {x.sua.tenuta}
              </small>
            </li>
          ))}
        </ul>
      )}
      {storico && passato.length > 0 && (
        <details>
          <summary>Storico ({passato.length})</summary>
          <Righe p={p} nota={nota} campo={storico} />
        </details>
      )}
    </Pannello>
  );
}

/** In Panoramica si vede a che cosa sta lavorando, senza cercarlo fra gli scopi. */
function Obiettivi(props: Props) {
  const { p, nota } = props,
    { progetti, turno_ogni: ogni } = suoi(props, "progetti", "turno_ogni");
  if (!progetti) return null;
  return (
    <Pannello titolo={progetti.etichetta} segreto vuoto={!leggiRighe(nota.fm.progetti).length}>
      <Righe p={p} nota={nota} campo={progetti} />
      {ogni && (
        <OgniGiorni p={p} nota={nota} campo={ogni} prima="Avanzamento automatico ogni" poi="giorni" segna="turno_il" />
      )}
    </Pannello>
  );
}

/** Dieci caselle; quanto vale una tappa lo dice la difficoltà. */
export function Avanzamento(props: Props) {
  const { p, nota } = props,
    { avanzamento } = suoi(props, "avanzamento");
  if (!avanzamento) return null;
  const ora = limita(numero(nota.fm.avanzamento) ?? 0, 0, PIENO),
    vale = perTappa(numero(nota.fm.difficolta) ?? 3),
    chiusa = ["done", "failed"].includes(testo(nota.fm.status));
  const metti = (n: number) => void p.note.scriviCampo(nota, avanzamento, limita(n, 0, PIENO) || null);
  const fine = () =>
    p.dadi.giudica("2d10", `${nota.nome}, conclusione`, (_, d) => conclude(ora, d[0] ?? 10, d[1] ?? 10));
  return (
    <Pannello titolo="Avanzamento" vuoto={!ora && nota.fm.status !== "active"}>
      <div class="gdr-caselle" role="img" aria-label={`${Math.floor(ora / 4)} caselle su 10`}>
        {caselle(ora).map((q, i) => (
          <span key={i} style={{ "--q": `${q * 25}%` }} />
        ))}
      </div>
      {!chiusa && (
        <div class="gdr-riga">
          <button class="gdr-piccolo" disabled={ora >= PIENO} onClick={() => metti(ora + vale)}>
            <Icona nome="plus" /> Segna una tappa
          </button>
          <button class="gdr-lieve gdr-piccolo" disabled={!ora} onClick={() => metti(ora - vale)}>
            Rimuovi una tappa
          </button>
          <button class="gdr-lieve gdr-piccolo" disabled={!ora} onClick={fine}>
            <Icona nome="dices" /> Tira la conclusione
          </button>
        </div>
      )}
    </Pannello>
  );
}

function Teoria(props: Props) {
  const { p, nota } = props,
    { complessita } = suoi(props, "complessita");
  if (!complessita) return null;
  const indizi = p.indice.legami(nota).filter((l) => l.relazione.id === "porta_a" && l.inversa && l.altra),
    trovati = indizi.filter((l) => l.altra!.fm.svelato === true).length,
    quanto = numero(nota.fm.complessita) ?? 3;
  return (
    <Pannello titolo="Teoria dei giocatori">
      <div class="gdr-riga">
        <span>
          Indizi trovati: <b>{trovati}</b> di {indizi.length}
        </span>
        <span>Complessità</span>
        <Conta nome="Complessità" ora={quanto} max={12} metti={(n) => void p.note.scriviCampo(nota, complessita, n)} />
        <button
          class="gdr-piccolo"
          onClick={() => p.dadi.giudica(`2d6${segno(trovati - quanto)}`, `${nota.nome}, teoria`, teoria)}
        >
          <Icona nome="dices" /> Verifica <small>2d6{segno(trovati - quanto)}</small>
        </button>
      </div>
    </Pannello>
  );
}

function Scorta(props: Props) {
  const { p, nota } = props,
    { scorta } = suoi(props, "scorta");
  if (!scorta) return null;
  const ora = testo(nota.fm.scorta);
  const metti = (v: string | null) => void p.note.scriviCampo(nota, scorta, v);
  const usa = () =>
    p.dadi.giudica(`1${ora}`, `${nota.nome}, scorta`, (n) => {
      const dopo = consuma(ora, n);
      if (dopo !== ora) metti(dopo);
      return dopo === ora ? "basta ancora" : dopo === ESAURITO ? "è finita" : `cala a ${dopo}`;
    });
  return (
    <Pannello titolo="Scorta" vuoto={!ora}>
      <div class="gdr-riga">
        <CampoNota p={p} campo={scorta} valore={ora} scrivi={(v) => metti(testo(v) || null)} />
        {DADI.includes(ora) && (
          <button class="gdr-piccolo" onClick={usa}>
            <Icona nome="dices" /> Usa
          </button>
        )}
        <small>Con 1 o 2 il dado si riduce di una taglia.</small>
      </div>
    </Pannello>
  );
}

const LIVELLI = [
  ["ricchezza", "Prosperità"],
  ["affollamento", "Popolazione"],
  ["fortificazione", "Difese"],
] as const;
/** I livelli di un insediamento, un gradino alla volta: sono i suoi assi, visti da un evento. */
function Gradini({ p, nota }: { p: Nucleo; nota: Nota }) {
  const campi = LIVELLI.flatMap(([k, nome]) => {
    const c = p.config.tipo(nota.tipo)?.campi.find((c) => c.chiave === k);
    return c ? [{ c, nome }] : [];
  });
  const muovi = (c: Campo, verso: 1 | -1) =>
    cambia(p, nota, (fm) => {
      const v = gradino(
        c.opzioni.map((o) => o.valore),
        testo(fm[c.chiave]),
        verso,
      );
      fm[c.chiave] = c.asse ? Number(v) : v;
    });
  return (
    <dl class="gdr-gradini">
      {campi.map(({ c, nome }) => {
        const ora = c.opzioni.findIndex((o) => o.valore === testo(nota.fm[c.chiave]));
        return (
          <div key={c.chiave}>
            <dt>{nome}</dt>
            <dd>
              <button
                class="gdr-x clickable-icon"
                aria-label={`${nome}: cala`}
                disabled={!ora}
                onClick={() => muovi(c, -1)}
              >
                <Icona nome="minus" />
              </button>
              <button
                class="gdr-x clickable-icon"
                aria-label={`${nome}: cresce`}
                disabled={ora === c.opzioni.length - 1}
                onClick={() => muovi(c, 1)}
              >
                <Icona nome="plus" />
              </button>
              {c.opzioni[ora]?.nome ?? <span class="gdr-piano">non detto</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
const eAbitato = (n: Nota) => n.tipo === "luogo" && n.fm.genere === "insediamento";
/** Un evento cambia gli insediamenti che tocca: si fa da qui, senza andare a cercarli. */
function Effetti({ p, nota }: Props) {
  const luoghi = new Set(
    p.indice.legami(nota).flatMap((l) => (l.altra && !l.finito && eAbitato(l.altra) ? [l.altra] : [])),
  );
  if (!luoghi.size) return null;
  return (
    <Pannello titolo="Effetti sugli insediamenti">
      {[...luoghi].map((n) => (
        <div key={n.file.path}>
          <LinkNota p={p} nota={n} da={nota.file.path} />
          <Gradini p={p} nota={n} />
        </div>
      ))}
    </Pannello>
  );
}

/** «Ogni N giorni», per quello che il tempo muove da solo. */
function OgniGiorni(props: { p: Nucleo; nota: Nota; campo: Campo; prima: string; poi: string; segna: string }) {
  const { p, nota, campo, prima, poi, segna } = props;
  return (
    <label class="gdr-riga gdr-corto gdr-piano">
      {prima}
      <input
        type="number"
        min={0}
        placeholder="—"
        value={numero(nota.fm[campo.chiave]) ?? ""}
        onChange={(e) => {
          const n = Math.min(9999, Math.max(0, Math.floor(Number(e.currentTarget.value) || 0)));
          cambia(p, nota, (fm) => {
            // Si conta da oggi: cambiare ritmo non fa scattare quello che è già passato.
            if (n) fm[campo.chiave] = n;
            else delete fm[campo.chiave];
            if (n && p.dati.oggi && (segna === "turno_il" || !testo(fm[segna]))) fm[segna] = p.tempo.segno(nota);
            if (!n && segna === "turno_il") delete fm[segna];
          });
        }}
      />
      {poi}
    </label>
  );
}

/** La casa del gruppo: se il mantenimento salta, si rovina di un gradino. */
export function Rifugio(props: Props) {
  const { p, nota } = props,
    { pagato_il: pagato, pagare_ogni: ogni } = suoi(props, "pagato_il", "pagare_ogni");
  if (!pagato || !ogni || nota.fm.genere !== "rifugio") return null;
  const integrita = numero(nota.fm.integrita) ?? 5,
    grado = props.tipo.campi.find((c) => c.chiave === "integrita")?.opzioni[integrita - 1]?.nome,
    oggi = p.tempo.oggi(),
    somma = leggiMovimento(nota.fm.mantenimento),
    costo = somma && somma.quante > 0 ? somma : null,
    conto = p.tempo.daPagare().find((x) => x.nota.file.path === nota.file.path);
  const metti = (n: number, paga: boolean) =>
    cambia(p, nota, (fm) => {
      fm.integrita = limita(n, 1, 5);
      if (paga && p.dati.oggi) fm.pagato_il = p.dati.oggi;
    });
  return (
    <Pannello titolo="Mantenimento">
      <p>
        {testo(nota.fm.mantenimento) || <span class="gdr-piano">Indicare il costo nel campo «Mantenimento».</span>}
        {testo(nota.fm.pagato_il) && <small> Pagato il {testo(nota.fm.pagato_il)}.</small>}
        {conto && oggi !== null && (
          <small class={conto.giorno <= oggi ? "gdr-errore" : ""}>
            {" "}
            {conto.detto[0]!.toUpperCase() + conto.detto.slice(1)}.
          </small>
        )}
      </p>
      <div class="gdr-riga">
        <span>
          Stato: <b>{grado}</b>
        </span>
        {oggi !== null && (
          <button class="gdr-piccolo" onClick={() => metti(integrita, true)}>
            Pagato
          </button>
        )}
        {oggi !== null && costo && p.cassa.righe().length > 0 && (
          <button
            class="gdr-piccolo"
            onClick={() =>
              void p.annulla.insieme(async () => {
                await p.note.cambiaFm(nota.file, (fm) => void (fm.pagato_il = p.dati.oggi));
                await p.cassa.segna({ ...costo, quante: -costo.quante, per: p.cassa.motivo("mantenimento", nota) });
              })
            }
          >
            <Icona nome="coins" /> Paga {conMigliaia(costo.quante)} {costo.che} dalla cassa
          </button>
        )}
        <button class="gdr-piccolo" disabled={integrita <= 1} onClick={() => metti(integrita - 1, oggi !== null)}>
          Trascurato
        </button>
        <button class="gdr-lieve gdr-piccolo" disabled={integrita >= 5} onClick={() => metti(integrita + 1, false)}>
          Riparato
        </button>
      </div>
      {oggi === null ? (
        <div class="gdr-riga">
          <span class="gdr-piano">Per registrare i pagamenti occorre la data del mondo.</span>
          <button class="gdr-piccolo" onClick={() => p.tempo.chiedi()}>
            <Icona nome="calendar" /> Imposta la data
          </button>
        </div>
      ) : (
        <OgniGiorni p={p} nota={nota} campo={ogni} prima="Pagamento ogni" poi="giorni" segna="pagato_il" />
      )}
    </Pannello>
  );
}

const NEGOZI = ["edificio", "quartiere", "insediamento"];
function InVendita({ p, nota }: Props) {
  if (!NEGOZI.includes(testo(nota.fm.genere)) && !lista(nota.fm.merce).length) return null;
  return (
    <Pannello titolo="In vendita" segreto vuoto={!lista(nota.fm.merce).length}>
      <BancoVendita p={p} nota={nota} />
    </Pannello>
  );
}
/** Il bottino scritto in un luogo, da dare a chi lo trova. */
function Tesoro({ p, nota }: Props) {
  const scritto = testo(nota.fm.bottino);
  if (!scritto || !p.indice.gruppo().length) return null;
  return (
    <section class="gdr-meccanica gdr-bottino">
      <h3>
        Chi lo prende <Segreto />
      </h3>
      <Spartisci p={p} da={nota} scritto={scritto} motivo="tesoro" />
    </section>
  );
}

const PANNELLI: Record<string, FunctionComponent<Props>> = {
  campagna: PannelloCampagna,
  avventura: PannelloAvventura,
  schema: Schema,
  diramazioni: Diramazioni,
  incontro: Incontro,
  influenza: Influenza,
  posizione: PosizioneFazione,
  obiettivi: Obiettivi,
  avanzamento: Avanzamento,
  teoria: Teoria,
  scorta: Scorta,
  effetti: Effetti,
  rifugio: Rifugio,
  tesoro: Tesoro,
  bottega: InVendita,
  cassa: ({ p, nota }) => (p.cassa.dove()?.file === nota.file ? <CassaDelGruppo p={p} /> : null),
  aggiunte: ({ p, nota }) =>
    p.cassa.dove()?.file === nota.file ? (
      <>
        <RegoleAlTavolo p={p} />
        <Tracce p={p} nota={nota} />
      </>
    ) : null,
  reputazione: Reputazione,
  trattativa: PannelloTrattativa,
  carattere: Carattere,
  conseguenze: Conseguenze,
  percorso: Percorso,
  famiglia: Famiglia,
  cariche: Cariche,
};
export const Pannelli = ({ nomi, ...props }: Props & { nomi: string[] }) => (
  <>
    {nomi.map((n) => {
      const P = PANNELLI[n];
      return P ? <P key={n} {...props} /> : null;
    })}
  </>
);
