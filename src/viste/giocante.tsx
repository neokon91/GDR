/** @file Riepilogo di un personaggio giocante. */
import { conSegno, modificatore, ricava, righeGiocante } from "../cuore/giocante";
import type { Campo, Modulo } from "../cuore/modello";
import { numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { FinestraLivello, puoGuidare } from "../finestre/livello";
import { classeArmatura, eArmatura } from "../cuore/progressione";
import { CampoNota } from "./campo";
import { Icona } from "./comuni";
import { magiaDi } from "../servizi/magia";
import { Magia } from "./magia";
import { Risorse } from "./risorse";
import { dopoRiposo, risorseDi } from "../cuore/attivita";
import { armatureSue } from "../servizi/equipaggiamento";
import { senzaLink } from "../cuore/modello";

type Props = {
  p: Nucleo;
  nota: Nota;
  m: Modulo;
  campi: Campo[];
  dati: Dati;
  scrivi: (chiave: string, v: unknown) => unknown;
};

/** La scheda di chi gioca, in tre righe: chi è, le caratteristiche, come sta. Il resto è nello statblock. */
export function Giocante({ p, nota, m, campi, dati, scrivi }: Props) {
  const righe = righeGiocante(m.regole).map((r) =>
    r.flatMap((x) => {
      const c = campi.find((c) => c.chiave === x.chiave);
      return c ? [{ ...x, c }] : [];
    }),
  );
  if (!righe.length) return null;
  const mancano = ricava(m.regole, dati),
    detti = Object.entries(mancano).flatMap(([k, v]) => {
      const c = campi.find((c) => c.chiave === k);
      // Sono gli stessi dei massimi: a dirli due volte si allunga il pulsante.
      if (!c || (k === "pf" && "pf_max" in mancano)) return [];
      const quanto = k === "iniziativa" || k === "bc" ? conSegno(v as number) : testo(v);
      return [`${/^\p{Lu}{2}/u.test(c.etichetta) ? c.etichetta : c.etichetta.toLowerCase()} ${quanto}`];
    });
  const pf = numero(dati.pf),
    max = numero(dati.pf_max),
    livello = numero(dati.livello),
    classe = testo(dati.classe) && campi.some((c) => c.chiave === "risorse"),
    ferito = pf !== undefined && max !== undefined && pf < max,
    spesi = Object.keys(oggetto(dati.slot_usati)).length > 0,
    risorse = risorseDi(p.contenuti.voci(), dati),
    usate = risorse.some((r) => r.usate > 0),
    // Quello che un riposo breve rende: le risorse che lo dicono, e gli slot del patto.
    torna = risorse.some((r) => r.usate > 0 && r.breve > 0),
    breve = !!magiaDi(p, dati)?.l?.breve;
  /** Quello che si indossa decide la CA; un di più scritto a mano resta. */
  const indossa = (che: Dati) =>
    void p.annulla.insieme(async () => {
      const voci = [...p.contenuti.voci(), ...sue],
        prima = classeArmatura(m.regole, voci, dati),
        dopo = classeArmatura(m.regole, voci, { ...dati, ...che }),
        ca = numero(dati.ca);
      await p.agganci.tutti(nota, {
        ...che,
        ...(dopo !== null && { ca: ca !== undefined && prima !== null ? ca + dopo - prima : dopo }),
      });
    });
  // Quelle che possiede: una nota nel mondo, magica o no, vale come una del catalogo.
  const sue = armatureSue(p, nota);
  const armature = campi.some((c) => c.chiave === "armatura") ? p.contenuti.voci().filter(eArmatura) : [];
  return (
    <div class="gdr-giocante">
      {righe.map((riga, i) => (
        <dl key={i} class={riga.some((x) => x.mod) ? "gdr-caratteristiche" : ""}>
          {riga.map(({ chiave, sigla, mod, c }) => {
            const n = mod ? modificatore(dati[chiave]) : undefined;
            return (
              <div key={chiave}>
                <dt>{sigla || c.etichetta}</dt>
                <dd>
                  <CampoNota p={p} campo={c} valore={dati[chiave]} scrivi={(v) => scrivi(chiave, v)} />
                  {mod && <small>{n === undefined ? "—" : conSegno(n)}</small>}
                </dd>
              </div>
            );
          })}
        </dl>
      ))}
      {armature.length > 0 && numero(dati.destrezza) !== undefined && (
        <div class="gdr-riga gdr-indossa">
          <label>
            Armatura{" "}
            <select
              class="dropdown"
              value={testo(dati.armatura)}
              onChange={(e) => indossa({ armatura: e.currentTarget.value || null })}
            >
              <option value="">nessuna</option>
              {sue.length > 0 && (
                <optgroup label="Possedute">
                  {sue.map((v) => (
                    <option key={v.id} value={v.nome}>
                      {senzaLink(v.nome)}
                    </option>
                  ))}
                </optgroup>
              )}
              {testo(dati.armatura) && ![...armature, ...sue].some((v) => v.nome === testo(dati.armatura)) && (
                <option value={testo(dati.armatura)}>{senzaLink(testo(dati.armatura))}</option>
              )}
              {armature.map((v) => (
                <option key={v.id} value={v.nome}>
                  {v.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={dati.scudo === true}
              onChange={(e) => indossa({ scudo: e.currentTarget.checked || null })}
            />{" "}
            Scudo
          </label>
        </div>
      )}
      {classe && <Risorse p={p} path={nota.file.path} dati={dati} scrivi={scrivi} />}
      <Magia p={p} nota={nota} dati={dati} scrivi={scrivi} />
      <div class="gdr-riga">
        {livello !== undefined && livello < (m.regole.livelli?.massimo ?? 0) && puoGuidare(p, nota) && (
          <button class="gdr-piccolo" onClick={() => new FinestraLivello(p, nota, livello + 1).open()}>
            <Icona nome="chevrons-up" /> Sali al {livello + 1}º livello
          </button>
        )}
        {detti.length > 0 && (
          <button
            class="gdr-piccolo"
            title="Compila solo i valori mancanti, modificabili in seguito."
            onClick={() =>
              void p.annulla.insieme(async () => {
                for (const [k, v] of Object.entries(mancano)) await scrivi(k, v);
              })
            }
          >
            <Icona nome="wand-sparkles" /> Calcola {detti.join(", ")}
          </button>
        )}
        {(torna || (spesi && breve)) && (
          <button
            class="gdr-piccolo"
            onClick={() =>
              void p.annulla.insieme(
                async () =>
                  void (await p.agganci.tutti(nota, {
                    ...(torna && { risorse_usate: dopoRiposo(risorse, true) }),
                    ...(breve && spesi && { slot_usati: null }),
                  })),
              )
            }
          >
            <Icona nome="coffee" /> Riposo breve
          </button>
        )}
        {(ferito || spesi || usate) && (
          <button
            class="gdr-piccolo"
            onClick={() =>
              void p.annulla.insieme(
                async () =>
                  void (await p.agganci.tutti(nota, {
                    ...(ferito && { pf: max }),
                    ...(spesi && { slot_usati: null }),
                    ...(usate && { risorse_usate: null }),
                  })),
              )
            }
          >
            <Icona nome="bed" /> Riposo:{" "}
            {[ferito && `PF a ${max}`, spesi && "recupera gli slot", usate && "recupera le risorse"]
              .filter(Boolean)
              .join(", ")}
          </button>
        )}
      </div>
    </div>
  );
}
