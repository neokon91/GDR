// A PORTATA DI MANO: i numeri del gruppo, le regole fissate e le condizioni, dentro «Gioca».
import { useState } from "preact/hooks";
import { cerca, conDadi, piano, type Voce } from "../cuore/catalogo";
import { numero } from "../cuore/valori";
import { FinestraNumeri } from "../finestre/creazione";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Breve } from "./breve";
import { Icona, LinkNota, Md, PuntiFerita, Sezione } from "./comuni";

/** Quelle aperte, finché Obsidian resta acceso. */
const aperte = new Set<string>();
const TROVATE = 8;

/** Quello che al tavolo si cerca di continuo: regole e note fissate, e le condizioni del gioco. */
export function Regole({ p }: { p: Nucleo }) {
  const { master, contenuti } = p,
    [q, setQ] = useState(""),
    [cond, setCond] = useState(""),
    [, ridisegna] = useState(0);
  const fissate = master.fissate(),
    condizioni = master.condizioni(),
    aperta = condizioni.find((v) => v.id === cond),
    consigliate = fissate.length ? [] : master.consigliate();
  const suo = piano(q.trim()),
    voci = suo ? cerca(contenuti.voci(), q, "", TROVATE) : [],
    note = suo
      ? p.indice
          .tutte()
          .filter((n) => piano(n.nome).includes(suo))
          .slice(0, TROVATE)
      : [];
  const prendi = (id: string) => {
    aperte.add(id);
    setQ("");
    if (!master.ha(id)) void master.fissa(id);
    else ridisegna((n) => n + 1);
  };
  return (
    <>
      <Sezione
        p={p}
        titolo="Regole e note"
        azioni={
          (fissate.length > 0 || condizioni.length > 0) && (
            <button
              class="gdr-lieve gdr-piccolo"
              title="Regole fissate e condizioni, due pagine A5 per foglio"
              onClick={() => void master.stampa()}
            >
              <Icona nome="printer" /> Stampa
            </button>
          )
        }
      >
        <div class="gdr-regole-fissate">
          <input
            type="search"
            aria-label="Cerca una regola o una nota da fissare"
            placeholder="Cerca una regola, un incantesimo, una nota"
            value={q}
            onInput={(e) => setQ(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              const id = voci[0] ? `voce:${voci[0].id}` : note[0]?.file.path;
              if (id) prendi(id);
            }}
          />
          {suo && (
            <div class="gdr-risultati">
              {voci.map((v) => (
                <button key={v.id} onClick={() => prendi(`voce:${v.id}`)}>
                  <Icona nome={master.ha(`voce:${v.id}`) ? "check" : "pin"} /> <b>{v.nome}</b>{" "}
                  <small>{v.riga || v.genere}</small>
                </button>
              ))}
              {note.map((n) => (
                <button key={n.file.path} onClick={() => prendi(n.file.path)}>
                  <Icona nome={master.ha(n.file.path) ? "check" : "pin"} /> <b>{n.nome}</b>{" "}
                  <small>{p.config.tipo(n.tipo)?.nome}</small>
                </button>
              ))}
              {!voci.length && !note.length && <p class="gdr-piano">Nessun risultato.</p>}
            </div>
          )}
          {consigliate.length > 0 && !suo && (
            <div class="gdr-vuoto">
              <p class="gdr-piano">
                Raccoglie regole e note da consultare rapidamente. Sono disponibili quelle di uso più frequente:{" "}
                {consigliate.map((v) => v.nome.toLowerCase()).join(", ")}.
              </p>
              <button class="mod-cta" onClick={() => void master.fissaConsigliate()}>
                <Icona nome="pin" /> Fissa le regole più usate
              </button>
            </div>
          )}
          {!fissate.length && !consigliate.length && !suo && (
            <p class="gdr-piano">Le note fissate restano disponibili da una sessione all'altra.</p>
          )}
          {fissate.map(({ id, voce, nota }, i) => (
            <details
              key={id}
              class="gdr-fissata"
              open={aperte.has(id)}
              onToggle={(e) => (e.currentTarget.open ? aperte.add(id) : aperte.delete(id))}
            >
              <summary>
                <b>{voce?.nome ?? nota!.nome}</b>{" "}
                <small>{voce ? voce.genere !== "Regole" && voce.riga : p.config.tipo(nota!.tipo)?.nome}</small>
              </summary>
              {voce ? <TestoVoce p={p} v={voce} /> : <Breve p={p} path={nota!.file.path} />}
              <div class="gdr-riga">
                {nota && <LinkNota p={p} nota={nota} nome="Apri la nota" />}
                {i > 0 && (
                  <button class="gdr-lieve gdr-piccolo" onClick={() => void master.sopra(id)}>
                    <Icona nome="arrow-up" /> Sposta in alto
                  </button>
                )}
                <button class="gdr-lieve gdr-piccolo" onClick={() => void master.fissa(id)}>
                  <Icona nome="pin-off" /> Rimuovi
                </button>
              </div>
            </details>
          ))}
        </div>
      </Sezione>
      {condizioni.length > 0 && (
        <Sezione p={p} titolo="Condizioni" chiusa>
          <div class="gdr-riga">
            {condizioni.map((v) => (
              <button
                key={v.id}
                class="gdr-piccolo"
                aria-pressed={cond === v.id}
                onClick={() => setCond(cond === v.id ? "" : v.id)}
              >
                {v.nome}
              </button>
            ))}
          </div>
          {aperta && (
            <div class="gdr-regole-fissate">
              <TestoVoce p={p} v={aperta} />
            </div>
          )}
        </Sezione>
      )}
    </>
  );
}
const TestoVoce = ({ p, v }: { p: Nucleo; v: Voce }) => (
  <Md p={p} testo={conDadi(p.contenuti.testo(v), p.config.modulo?.dado)} path="" classe="gdr-voce-testo" />
);

/** I numeri che si chiedono ai giocatori ogni cinque minuti, e i PF da tenere aggiornati. */
export function GruppoInBreve({ p, sullaMappa = false }: { p: Nucleo; sullaMappa?: boolean }) {
  const gruppo = p.indice.gruppo();
  const colonne = p.master.colonne(),
    conPf = !!p.config.modulo?.campi.personaggio?.some((c) => c.chiave === "pf");
  if (!gruppo.length || !(conPf || colonne.length)) return null;
  return (
    <Sezione p={p} titolo="Il gruppo">
      <div class="gdr-scorre">
        <table class="gdr-in-breve">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              {conPf && <th scope="col">PF</th>}
              {colonne.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {gruppo.map((n) => (
              <tr key={n.file.path}>
                <th scope="row">
                  <LinkNota p={p} nota={n} />
                </th>
                {conPf && (
                  <td>
                    <Pf p={p} nota={n} />
                  </td>
                )}
                {p.master.valori(n).map((v, i) => (
                  <td key={i}>{v || <span class="gdr-piano">–</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sullaMappa && (
        <button class="gdr-lieve gdr-piccolo" onClick={() => void p.atlas.gruppo(gruppo)}>
          <Icona nome="map-pin" /> Posa il gruppo sulla mappa
        </button>
      )}
      {/* Una riga di trattini non serve a nessuno: da qui si riempie. */}
      {colonne.length > 0 && gruppo.some((n) => !p.master.valori(n).some(Boolean)) && (
        <button class="gdr-piccolo" onClick={() => new FinestraNumeri(p).open()}>
          <Icona nome="table" /> Inserisci i numeri del gruppo
        </button>
      )}
    </Sezione>
  );
}
function Pf({ p, nota }: { p: Nucleo; nota: Nota }) {
  const g = p.qui.numeri(nota),
    ora = numero(g.pf),
    max = numero(g.pf_max),
    adesso = ora ?? max;
  return (
    <PuntiFerita nome={nota.nome} adesso={adesso} max={max} scrivi={(poi) => void p.agganci.aMano(nota, "pf", poi)} />
  );
}
