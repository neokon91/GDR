import type Nucleo from "../main";
import { leggiTabella } from "../cuore/tabelle";
import { Aggiungi, Icona, Md, useMondo } from "./comuni";

export function Tabella({ p, path, corpo }: { p: Nucleo; path: string; corpo: string }) {
  useMondo(p);
  const righe = leggiTabella(corpo),
    ultimo = p.tabelle.esiti.get(path);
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
      {righe.length ? (
        <table>
          <tbody>
            {righe.map((r, i) => (
              <tr key={i} class={ultimo && ultimo.numero >= r.da && ultimo.numero <= r.a ? "gdr-uscita" : ""}>
                <td>{r.da === r.a ? r.da : `${r.da}–${r.a}`}</td>
                <td>
                  <Md p={p} testo={r.testo} path={path} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p class="gdr-piano">
          Una voce per riga. <code>3x Nebbia</code> esce più spesso, <code>{"{1d4}"} lupi</code> tira da sé,{" "}
          <code>[[Altra tabella]]</code> passa a quella.
        </p>
      )}
      <Aggiungi
        p={p}
        id={path + "tabella"}
        etichetta="Una voce nuova"
        fatto={(t) => void p.tabelle.aggiungiRiga(path, t)}
      />
    </div>
  );
}
