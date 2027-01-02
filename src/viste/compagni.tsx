/** @file Compagni di viaggio: elenco nel gruppo e lealtà a fine sessione. */
import { useState } from "preact/hooks";
import { senzaLink } from "../cuore/modello";
import { testo } from "../cuore/valori";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import { TIPI } from "../servizi/compagni";
import type { Nota } from "../servizi/indice";
import { ConLink, Icona, LinkNota, Sezione } from "./comuni";
import { Volto } from "./volto";

/** Selezione o creazione di un compagno. */
export function scegliCompagno(p: Nucleo) {
  const gia = new Set(p.compagni.brigata().map((n) => n.file));
  new ScegliNota(p, new Set(TIPI), "", (v) => {
    if (typeof v === "string")
      void p.note
        .crea("personaggio", v, { genere: "principale" })
        .then((f) => f && p.compagni.cambia({ file: f, nome: f.basename, tipo: "personaggio", fm: {} }, true));
    else if (!eVoce(v) && !gia.has(v.file) && p.compagni.puo(v)) void p.compagni.cambia(v, true);
  }).open();
}

export function CompagniDelGruppo({ p }: { p: Nucleo }) {
  const tutti = p.compagni.tutti();
  if (!tutti.length) return null;
  return (
    <div class="gdr-compagni">
      {tutti.map((n) => (
        <div key={n.file.path} class="gdr-compagno">
          <Volto p={p} nota={n} />
          <div>
            <LinkNota p={p} nota={n} />
            <small>{["viaggia con il gruppo", p.reputazione.di(n).valore].filter(Boolean).join(", ")}</small>
          </div>
          <button
            class="gdr-x clickable-icon"
            aria-label={`${n.nome} lascia il gruppo`}
            onClick={() => void p.compagni.cambia(n, false)}
          >
            <Icona nome="user-minus" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Variazione dell'atteggiamento dei compagni a fine sessione, applicata solo dopo conferma. */
export function LealtaCompagni({ p }: { p: Nucleo }) {
  const tutti = p.compagni.tutti();
  if (!tutti.length) return null;
  return (
    <Sezione p={p} titolo="Compagni di viaggio">
      {tutti.map((n) => (
        <Lealta key={n.file.path} p={p} nota={n} />
      ))}
    </Sezione>
  );
}
function Lealta({ p, nota }: { p: Nucleo; nota: Nota }) {
  const [verso, setVerso] = useState<1 | -1 | 0>(0),
    [perche, setPerche] = useState("");
  const vuole = testo(nota.fm.obiettivo),
    limite = testo(nota.fm.limite),
    ora = p.compagni.passo(nota, 1).ora,
    dopo = verso ? p.compagni.passo(nota, verso).dopo : ora;
  const scegli = (v: 1 | -1) => {
    setVerso(verso === v ? 0 : v);
    // Il motivo proposto riprende i dati della scheda e resta modificabile.
    setPerche(v > 0 ? (vuole ? "vicino al suo obiettivo" : "") : limite ? "limite morale superato" : "");
  };
  return (
    <div class="gdr-proposta">
      <div>
        <LinkNota p={p} nota={nota} /> <small>{ora}</small>
        {vuole && (
          <p>
            Obiettivo: <ConLink p={p} testo={vuole} da={nota.file.path} />
          </p>
        )}
        {limite && <p>Limite morale: {senzaLink(limite)}</p>}
        {verso !== 0 && (
          <form
            class="gdr-riga"
            onSubmit={(e) => {
              e.preventDefault();
              void p.reputazione.cambia(nota, dopo, perche.trim());
              setVerso(0);
            }}
          >
            <input
              type="text"
              aria-label={`Motivo della variazione per ${nota.nome}`}
              placeholder="Motivo"
              value={perche}
              onInput={(e) => setPerche(e.currentTarget.value)}
            />
            <button type="submit" class="mod-cta" disabled={dopo === ora}>
              Da {ora} a {dopo}
            </button>
          </form>
        )}
        {p.compagni.incerto(nota) && (
          <button class="gdr-lieve gdr-piccolo" onClick={() => void p.compagni.cambia(nota, false)}>
            <Icona nome="user-minus" /> Lascia il gruppo
          </button>
        )}
      </div>
      <span class="gdr-riga">
        <button class="gdr-piccolo" aria-pressed={verso === 1} onClick={() => scegli(1)}>
          <Icona nome="trending-up" /> Si avvicina
        </button>
        <button class="gdr-piccolo" aria-pressed={verso === -1} onClick={() => scegli(-1)}>
          <Icona nome="trending-down" /> Si allontana
        </button>
      </span>
    </div>
  );
}
