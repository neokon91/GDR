/** @file Editor e tiro di una tabella casuale. */
import { useEffect, useRef, useState } from "preact/hooks";
import { senzaLink } from "../cuore/modello";
import { daElenco, leggiTabella, type RigaTabella } from "../cuore/tabelle";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { CampoNota } from "./campo";
import { Aggiungi, Icona, LinkNota, Md, useMondo } from "./comuni";
import { Tieni } from "./generatori";

export function Tabella({ p, path, corpo }: { p: Nucleo; path: string; corpo: string }) {
  useMondo(p);
  const [alcuni, setAlcuni] = useState<string[]>([]);
  const righe = leggiTabella(corpo),
    ultimo = p.tabelle.esiti.get(path),
    nota = p.indice.nota(path),
    esce = p.config.tipo("tabella")?.campi.find((c) => c.chiave === "nota_da_creare"),
    dado = p.config.tipo("tabella")?.campi.find((c) => c.chiave === "dado"),
    posti = nota ? p.qui.verso(nota, "si_trova_in") : [];
  return (
    <div class="gdr gdr-tabella" style={{ "--gdr-tinta": "var(--color-cyan)" }}>
      {righe.length > 0 && (
        <header class="gdr-testata gdr-testa">
          <span class="gdr-tipo-nota">
            <Icona nome="list" /> Tabella <small>{testo(nota?.fm.dado) || `1d${righe.at(-1)!.a}`}</small>
          </span>
          <button class="mod-cta" onClick={() => void p.tabelle.tira(path)}>
            <Icona nome="dices" /> Tira
          </button>
          {righe.length > QUANTI && (
            <button onClick={() => void p.tabelle.alcuni(path, QUANTI).then(setAlcuni)}>Tira {QUANTI}</button>
          )}
          {ultimo && <Md p={p} testo={ultimo.testo} path={path} classe="gdr-esito" />}
        </header>
      )}
      {alcuni.length > 0 && (
        <ul>
          {alcuni.map((x) => (
            <li key={x}>
              <Md p={p} testo={x} path={path} />
            </li>
          ))}
        </ul>
      )}
      {ultimo && (
        <Tieni
          key={ultimo.numero + ultimo.testo}
          p={p}
          tipo={p.config.tipo(testo(nota?.fm.nota_da_creare))?.id ?? ""}
          nome=""
          campi={{ in_breve: senzaLink(ultimo.testo) }}
        />
      )}
      {righe.length ? (
        <table>
          <tbody>
            {righe.map((r) => (
              <Voce
                key={r.riga + r.scritta}
                p={p}
                path={path}
                r={r}
                uscita={!!ultimo && ultimo.numero >= r.da && ultimo.numero <= r.a}
              />
            ))}
          </tbody>
        </table>
      ) : null}
      <Aggiungi
        p={p}
        id={path + "tabella"}
        etichetta="Una voce nuova"
        fatto={(t) => void p.tabelle.aggiungi(path, [t])}
      />
      <Incolla p={p} path={path} vuota={!righe.length} />
      <p class="gdr-piano">
        <code>3x Nebbia</code> esce tre volte più spesso; <code>1-4 Nebbia</code> segue i numeri scritti, come nei
        manuali; <code>{"{1d4}"} lupi</code> tira il dado, <code>[[Altra tabella]]</code> tira su quella, e{" "}
        <code>{"{[[Altra tabella]]}"}</code> lo fa in mezzo a una frase. <code>{"{personaggio}"}</code>,{" "}
        <code>{"{creatura}"}</code>, <code>{"{luogo}"}</code>, <code>{"{fazione}"}</code>, <code>{"{diceria}"}</code> e{" "}
        <code>{"{nome}"}</code> pescano dal mondo, prima vicino al gruppo.
      </p>
      {nota && esce && (
        <div class="gdr-riga gdr-piano">
          <span>Conservando un risultato si crea</span>
          <CampoNota
            p={p}
            campo={esce}
            valore={nota.fm.nota_da_creare}
            scrivi={(v) => void p.note.scriviCampo(nota, esce, v)}
          />
          {dado && (
            <>
              <span>Dado</span>
              <CampoNota
                p={p}
                campo={dado}
                valore={nota.fm.dado}
                scrivi={(v) => void p.note.scriviCampo(nota, dado, v)}
              />
            </>
          )}
          {posti.length > 0 && <span>Vale a</span>}
          {posti.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} da={path} />
          ))}
        </div>
      )}
    </div>
  );
}

const QUANTI = 3;
/** Inserimento di un elenco completo, da testo o da quelli predefiniti. */
function Incolla({ p, path, vuota }: { p: Nucleo; path: string; vuota: boolean }) {
  const [aperto, setAperto] = useState(false),
    [t, setT] = useState("");
  const pronti = vuota ? p.carattere.elenchi() : [];
  const righe = daElenco(t);
  if (!aperto)
    return (
      <div class="gdr-riga">
        <button class="gdr-lieve gdr-piccolo" onClick={() => setAperto(true)}>
          <Icona nome="clipboard-paste" /> Incolla un elenco
        </button>
        {pronti.length > 0 && (
          <select
            class="dropdown"
            aria-label="Parti da un elenco pronto"
            value=""
            onChange={(e) =>
              void p.tabelle.aggiungi(path, pronti.find((x) => x.nome === e.currentTarget.value)?.voci ?? [])
            }
          >
            <option value="">Parti da un elenco pronto…</option>
            {pronti.map((x) => (
              <option key={x.nome}>{x.nome}</option>
            ))}
          </select>
        )}
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void p.tabelle.aggiungi(path, righe).then(() => (setT(""), setAperto(false)));
      }}
    >
      <textarea
        class="gdr-incolla"
        rows={6}
        aria-label="Elenco da incollare"
        placeholder="Una voce per riga, un elenco puntato o una tabella Markdown"
        value={t}
        onInput={(e) => setT(e.currentTarget.value)}
      />
      <div class="gdr-riga">
        <button type="submit" class="mod-cta" disabled={!righe.length}>
          {righe.length ? `Aggiungi ${righe.length} ${righe.length === 1 ? "voce" : "voci"}` : "Aggiungi"}
        </button>
        <button type="button" onClick={() => setAperto(false)}>
          Annulla
        </button>
      </div>
    </form>
  );
}

function Voce({ p, path, r, uscita }: { p: Nucleo; path: string; r: RigaTabella; uscita: boolean }) {
  const [scrive, setScrive] = useState(false);
  const casella = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (scrive) casella.current?.focus();
  }, [scrive]);
  const salva = (t: string) => {
    setScrive(false);
    if (t.trim() !== r.scritta) void p.tabelle.cambiaRiga(path, r, t);
  };
  return (
    <tr class={uscita ? "gdr-uscita" : ""}>
      <td>{r.da === r.a ? r.da : `${r.da}–${r.a}`}</td>
      <td>
        {scrive ? (
          <input
            ref={casella}
            type="text"
            defaultValue={r.scritta}
            onBlur={(e) => salva(e.currentTarget.value.trim() || r.scritta)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key !== "Escape") return;
              e.currentTarget.value = r.scritta;
              e.currentTarget.blur();
            }}
          />
        ) : (
          <Md p={p} testo={r.testo} path={path} />
        )}
      </td>
      <td class="gdr-comandi">
        <button class="gdr-x clickable-icon" aria-label={`Modifica: ${r.testo}`} onClick={() => setScrive(true)}>
          <Icona nome="pencil" />
        </button>
        <button
          class="gdr-x clickable-icon"
          aria-label={`Rimuovi: ${r.testo}`}
          onClick={() => void p.tabelle.cambiaRiga(path, r, "")}
        >
          <Icona nome="x" />
        </button>
      </td>
    </tr>
  );
}
