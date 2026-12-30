// ATTORNO AL COMBATTIMENTO: quanto è duro prima, quanto fa un colpo durante, chi resta dopo. Turni, punti ferita e
// condizioni li tiene Atlas sulla mappa; dove Atlas non c'è, l'ordine sta in `turni.tsx`.
import { useEffect, useState } from "preact/hooks";
import { conta, type Pedina } from "../cuore/scena";
import { combattenti, type Combattente } from "../cuore/scontro";
import { haCrescita, peDi } from "../cuore/livelli";
import { colpisci, sfida } from "../cuore/sfida";
import { numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Bottino } from "./bottino";
import { Icona, LinkNota, pronta } from "./comuni";
import { Misura } from "./misura";
import { Livello } from "./livello";

const conPunti = (n: number) => Math.round(n).toLocaleString("it-IT");

/** Prima: quanto pesa sul gruppo com'è adesso. */
export function Difficolta({ p, path, cc }: { p: Nucleo; path: string; cc: Combattente[] }) {
  const m = p.config.modulo;
  if (!m || !m.regole.sfida || !cc.length) return null;
  const chi = p.scontri.avversari(path, cc),
    muti = chi.filter((x) => x.vale === undefined),
    totale = chi.reduce((n, x) => n + (x.vale ?? 0) * x.quanti, 0),
    gruppo = p.indice.gruppo(),
    livelli = gruppo.flatMap((n) => numero(p.qui.numeri(n).livello) ?? []),
    senza = gruppo.filter((n) => numero(p.qui.numeri(n).livello) === undefined);
  if (!chi.length) return null;
  // Di nessuno si sa quanto vale: una barra vuota direbbe che è facile.
  if (muti.length === chi.length)
    return (
      <section class="gdr-meccanica">
        <h3>Difficoltà</h3>
        <p class="gdr-piano">Non calcolabile: nessun avversario ha un grado di sfida.</p>
        <SenzaGrado p={p} muti={muti} />
      </section>
    );
  const s = livelli.length ? sfida(m.regole, livelli, totale) : null;
  const alta = s?.soglie.at(-1)?.punti ?? 0;
  return (
    <section class="gdr-meccanica">
      <h3>Difficoltà</h3>
      {s ? (
        <>
          <p>
            <b>{s.nome.charAt(0).toUpperCase() + s.nome.slice(1)}</b>, {conPunti(totale)} PE per {livelli.length}{" "}
            {livelli.length === 1 ? "personaggio" : "personaggi"}
          </p>
          <div class="gdr-barra" role="img" aria-label={`${conPunti(totale)} punti su ${conPunti(alta)}`}>
            <span style={{ width: `${Math.min(100, (100 * totale) / (alta * 1.25))}%` }} />
            {s.soglie.map((x) => (
              <i key={x.nome} style={{ left: `${(100 * x.punti) / (alta * 1.25)}%` }} />
            ))}
          </div>
          <small class="gdr-piano">{s.soglie.map((x) => `${x.nome} fino a ${conPunti(x.punti)}`).join(", ")}</small>
        </>
      ) : (
        <p class="gdr-piano">
          {conPunti(totale)} PE. Per valutare la difficoltà{" "}
          {gruppo.length ? "manca il livello del gruppo" : "aggiungi i personaggi dei giocatori, dalla Home"}.
        </p>
      )}
      {senza.length > 0 && (
        <div class="gdr-riga">
          {livelli.length > 0 && (
            <span class="gdr-piano">Manca il livello di {senza.map((n) => n.nome).join(", ")}.</span>
          )}
          <Livello p={p} chi={senza} solo />
        </div>
      )}
      {muti.length > 0 && <p class="gdr-errore">Esclusi dal calcolo perché senza grado di sfida:</p>}
      <SenzaGrado p={p} muti={muti} />
    </section>
  );
}

/** Chi non ha numeri li prende da qui, senza passare dalla sua nota. */
function SenzaGrado({ p, muti }: { p: Nucleo; muti: { c: Combattente; nota?: Nota | null }[] }) {
  const m = p.config.modulo;
  if (!m) return null;
  const viste = new Set<string>();
  return (
    <>
      {muti.map(({ c, nota }) => {
        if (viste.has(c.nome)) return null;
        viste.add(c.nome);
        return (
          <div key={c.nome} class="gdr-riga">
            <strong>{c.nome}</strong>
            {nota && !nota.altrui ? (
              <>
                {p.contenuti.voci().some((v) => p.contenuti.scambiaNumeri(v, nota.tipo)) && (
                  <button class="gdr-lieve gdr-piccolo" onClick={() => p.contenuti.chiediCome(nota)}>
                    <Icona nome="link" /> Usa le statistiche del catalogo
                  </button>
                )}
                <Misura p={p} nota={nota} m={m} dati={p.qui.numeri(nota)} />
              </>
            ) : (
              <span class="gdr-piano">nessuna nota con le statistiche</span>
            )}
          </div>
        );
      })}
    </>
  );
}

/** Durante: quanto toglie davvero questo colpo. Il numero si scrive poi sul token di Atlas. */
export function Colpo({ p, nota }: { p: Nucleo; nota: Nota }) {
  const m = p.config.modulo,
    tipi = m?.regole.danni ?? [],
    gioco = p.qui.numeri(nota);
  const [quanti, setQuanti] = useState(""),
    [tipo, setTipo] = useState("");
  if (!m || !tipi.length || numero(gioco.ca) === undefined) return null;
  const n = numero(quanti);
  const c = n ? colpisci(m.regole, gioco, n, tipo) : null;
  return (
    <div class="gdr-riga gdr-colpo">
      <input
        type="number"
        min={0}
        aria-label={`Danni a ${nota.nome}`}
        placeholder="Danni"
        value={quanti}
        onInput={(e) => setQuanti(e.currentTarget.value)}
      />
      <select class="dropdown" aria-label="Tipo di danno" value={tipo} onChange={(e) => setTipo(e.currentTarget.value)}>
        <option value="">di che tipo?</option>
        {tipi.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      {c && (
        <span>
          <b>−{c.danni}</b>
          {c.perche && ` (${c.perche})`}
          {c.concentrazione > 0 && <small> Se è concentrato: CD {c.concentrazione}</small>}
        </span>
      )}
    </div>
  );
}

/** Le pedine come stanno adesso. Atlas salva la mappa mentre si gioca: si rilegge ogni volta che cambia. */
function usePedine(p: Nucleo, path: string, mappa: string): Pedina[] {
  const [pedine, setPedine] = useState<Pedina[]>([]);
  useEffect(() => {
    if (!mappa) return;
    let vivo = true;
    const leggi = () => void p.atlas.pedine(path).then((x) => vivo && setPedine(x));
    leggi();
    const quando = p.app.vault.on("modify", (f) => f.path.endsWith(".atlasmap") && leggi());
    return () => {
      vivo = false;
      p.app.vault.offref(quando);
    };
  }, [path, mappa]);
  return pedine;
}
function Campo({ pedine }: { pedine: Pedina[] }) {
  if (!pedine.some((x) => x.caduta || (x.pf ?? 0) < (x.max ?? 0))) return null;
  return (
    <ul class="gdr-campo-battaglia">
      {conta(pedine).map((x) => (
        <li key={x.nome}>
          <b>{x.nome}</b>:{" "}
          {x.quanti === 1
            ? x.caduti
              ? "a terra"
              : x.ferito || "illeso"
            : `${x.caduti === x.quanti ? "tutti" : x.caduti || "nessuno"} a terra su ${x.quanti}`}
        </li>
      ))}
    </ul>
  );
}
/** I PF dei giocanti restano sulla pedina: un clic li porta nella scheda, da dove riparte la sessione dopo. */
function Feriti({ p, pedine }: { p: Nucleo; pedine: Pedina[] }) {
  const pg = p.indice.gruppo().flatMap((n) => {
    const x = pedine.find((x) => x.path === n.file.path);
    if (!x || x.pf === null) return [];
    const ora = numero(p.qui.numeri(n).pf) ?? x.max;
    return ora === x.pf ? [] : [{ n, pf: x.pf, max: x.max }];
  });
  if (!pg.length) return null;
  const riporta = () =>
    void p.annulla.insieme(async () => {
      for (const { n, pf } of pg) await p.agganci.aMano(n, "pf", pf);
    });
  return (
    <div class="gdr-riga">
      <span>{pg.map(({ n, pf, max }) => `${n.nome} è a ${pf}${max === null ? "" : ` PF su ${max}`}`).join(", ")}.</span>
      <button type="button" class="gdr-piccolo" onClick={riporta}>
        Scrivi i PF nelle schede
      </button>
    </div>
  );
}
const FINI = { personaggio: ["morto", "prigioniero"], creatura: ["morta", "prigioniera"] } as Record<string, string[]>;
/** Dopo: chi non c'è più. Solo per chi ha una storia sua; di tre goblin basta sapere che sono finiti. */
export function DopoLoScontro({ p, path, dati }: { p: Nucleo; path: string; dati: Dati }) {
  const nota = p.indice.nota(path),
    m = p.config.modulo;
  const [aperto, setAperto] = useState(false);
  const sulCampo = usePedine(p, path, aperto || !!testo(nota?.fm.esito) ? testo(nota?.fm.mappa) || "?" : "");
  if (!nota) return null;
  const cc = combattenti(dati),
    chi = p.scontri.avversari(path, cc),
    // Chi viene dal catalogo si riconosce dal nome: la sua nota l'ha creata Atlas dopo.
    nemici = new Set(chi.flatMap((x) => [x.c.nome, ...(x.nota ? [x.nota.file.path] : [])])),
    aTerra = new Set(sulCampo.filter((x) => x.caduta).map((x) => x.path));
  const loro = chi.flatMap((x) =>
    x.nota && (x.nota.tipo === "personaggio" || x.nota.fm.unica === true) ? [x.nota] : [],
  );
  const pe = m ? chi.reduce((n, x) => n + (x.vale ?? 0) * x.quanti, 0) : 0,
    quanti = p.indice.gruppo().length,
    aTesta = quanti ? Math.floor(pe / quanti) : 0;
  if (!cc.length) return null;
  if (!aperto && !testo(nota.fm.esito))
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setAperto(true)}>
        <Icona nome="flag" /> Concludi lo scontro
      </button>
    );
  return (
    <section class="gdr-meccanica">
      <h3>Dopo lo scontro</h3>
      {pe > 0 && quanti > 0 && (
        <div class="gdr-riga">
          <span>
            {conPunti(pe)} PE, {conPunti(aTesta)} a testa.
          </span>
          {m && haCrescita(m.regole) && aTesta > 0 && (
            <button
              class="gdr-piccolo"
              disabled={!!nota.fm.pe_dati}
              title="Si sommano a quelli di ogni personaggio. La Home segnala chi può avanzare di livello"
              onClick={() =>
                void p.annulla.insieme(async () => {
                  for (const n of p.indice.gruppo())
                    await p.agganci.aMano(n, "pe", peDi(m.regole, p.qui.numeri(n)) + aTesta);
                  await p.note.cambiaFm(nota.file, (fm) => void (fm.pe_dati = aTesta));
                })
              }
            >
              {nota.fm.pe_dati ? "Già nelle schede" : "Aggiungi alle schede"}
            </button>
          )}
        </div>
      )}
      <Campo pedine={sulCampo.filter((x) => nemici.has(x.path) || nemici.has(x.nome))} />
      <Feriti p={p} pedine={sulCampo} />
      {loro.map((n) => {
        const c = p.config.tipo(n.tipo)!.campi.find((c) => c.chiave === "stato")!;
        return (
          <div key={n.file.path} class="gdr-riga">
            <LinkNota p={p} nota={n} da={path} />
            {FINI[n.tipo]!.map((s) => (
              <button
                key={s}
                class="gdr-piccolo"
                aria-pressed={n.fm.stato === s}
                onClick={() => void p.note.scriviCampo(n, c, n.fm.stato === s ? null : s)}
              >
                {s}
              </button>
            ))}
            {aTerra.has(n.file.path) && !testo(n.fm.stato) && <small>è a terra sulla mappa</small>}
            {FINI[n.tipo]!.includes(testo(n.fm.stato)) && <small>aprire la nota per le conseguenze</small>}
          </div>
        );
      })}
      <Bottino p={p} scontro={nota} nemici={chi.flatMap((x) => x.nota ?? [])} />
      {testo(nota.fm.esito) ? (
        <p>{testo(nota.fm.esito)}</p>
      ) : (
        <form
          class="gdr-riga"
          onSubmit={(e) => {
            e.preventDefault();
            const t = new FormData(e.currentTarget).get("esito");
            if (typeof t === "string" && t.trim()) void p.scontri.finito(nota, t.trim());
          }}
        >
          <input
            ref={pronta}
            name="esito"
            type="text"
            aria-label="Esito dello scontro"
            placeholder="Esito dello scontro"
          />
          <button type="submit" class="mod-cta">
            Segna come giocato
          </button>
        </form>
      )}
    </section>
  );
}
