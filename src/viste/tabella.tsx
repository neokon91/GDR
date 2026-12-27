import { useEffect, useRef, useState } from "preact/hooks";
import type Nucleo from "../main";
import { senzaLink } from "../cuore/modello";
import { leggiTabella, type RigaTabella } from "../cuore/tabelle";
import { testo } from "../cuore/valori";
import { CampoNota } from "./campo";
import { Aggiungi, Icona, LinkNota, Md, useMondo } from "./comuni";
import { Tieni } from "./generatori";

export function Tabella({ p, path, corpo }: { p: Nucleo; path: string; corpo: string }) {
  useMondo(p);
  const righe = leggiTabella(corpo),
    ultimo = p.tabelle.esiti.get(path),
    nota = p.indice.nota(path),
    esce = p.config.tipo("tabella")?.campi.find((c) => c.chiave === "esce"),
    posti = nota ? p.qui.verso(nota, "si_trova_in") : [];
  return (
    <div class="gdr gdr-tabella" style={{ "--gdr-tinta": "var(--color-cyan)" }}>
      {righe.length > 0 && (
        <header class="gdr-testata gdr-testa">
          <span class="gdr-tipo-nota">
            <Icona nome="list" /> Tabella <small>1d{righe.at(-1)!.a}</small>
          </span>
          <button class="mod-cta" onClick={() => void p.tabelle.tira(path)}>
            <Icona nome="dices" /> Tira
          </button>
          {ultimo && <Md p={p} testo={ultimo.testo} path={path} classe="gdr-esito" />}
        </header>
      )}
      {ultimo && (
        <Tieni
          key={ultimo.numero + ultimo.testo}
          p={p}
          tipo={p.config.tipo(testo(nota?.fm.esce))?.id ?? ""}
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
        fatto={(t) => void p.tabelle.aggiungiRiga(path, t)}
      />
      <p class="gdr-piano">
        <code>3x Nebbia</code> esce tre volte più spesso, <code>{"{1d4}"} lupi</code> tira il dado,{" "}
        <code>[[Altra tabella]]</code> tira su quella. <code>{"{personaggio}"}</code>, <code>{"{creatura}"}</code>,{" "}
        <code>{"{luogo}"}</code>, <code>{"{fazione}"}</code>, <code>{"{diceria}"}</code> e <code>{"{nome}"}</code>{" "}
        pescano dal mondo, prima vicino al gruppo.
      </p>
      {nota && esce && (
        <div class="gdr-riga gdr-piano">
          <span>Conservando un risultato si crea</span>
          <CampoNota p={p} campo={esce} valore={nota.fm.esce} scrivi={(v) => void p.note.scriviCampo(nota, esce, v)} />
          {posti.length > 0 && <span>Vale a</span>}
          {posti.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} da={path} />
          ))}
        </div>
      )}
    </div>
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
