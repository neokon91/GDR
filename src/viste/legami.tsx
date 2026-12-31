/** @file Relazioni di una nota, citazioni e nomi da collegare. */
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type Nucleo from "../main";
import { chiaveLegame, postoLegame, type Verso } from "../cuore/modello";
import type { Legame, Nota } from "../servizi/indice";
import { Icona, LinkNota, useMondo } from "./comuni";

/** I legami di una nota. L'inverso non è scritto da nessuna parte: si ricava. */
export function Legami({
  p,
  path,
  senza = [],
  dentro,
  children,
}: {
  p: Nucleo;
  path: string;
  senza?: string[];
  dentro?: boolean;
  children?: ComponentChildren;
}) {
  useMondo(p);
  const nota = p.indice.nota(path);
  if (!nota) return null;
  const tipo = p.config.tipo(nota.tipo);
  const posto = (l: Legame) => (tipo ? postoLegame(tipo, chiaveLegame(l.relazione, l.inversa)) : 0);
  const sezione = (l: Legame) =>
    tipo?.sezioni.find((a) => a.relazioni.includes(chiaveLegame(l.relazione, l.inversa)))?.titolo ?? "Altri legami";
  const legami = p.indice
      .legami(nota)
      .filter((l) => !senza.includes(l.relazione.id))
      .sort((a, b) => posto(a) - posto(b)),
    gruppi = [...new Set(legami.map((l) => l.etichetta))].map((etichetta) => {
      const suoi = legami.filter((l) => l.etichetta === etichetta);
      return { etichetta, suoi, sezione: sezione(suoi[0]!) };
    }),
    // Pochi legami si leggono senza titoli; quando sono tanti, le sezioni li dividono per tema.
    sezioni = gruppi.length > POCHI ? [...new Set(tipo?.sezioni.map((a) => a.titolo)), "Altri legami"] : [""];
  return (
    <div class={dentro ? "gdr-legami-dentro" : "gdr gdr-legami"}>
      <div class="gdr-testa">
        {dentro ? <span /> : <h2 class="gdr-titolo">Collegamenti</h2>}
        <button onClick={() => p.legami.collega(nota)}>
          <Icona nome="link" /> Collega
        </button>
      </div>
      {children}
      {!legami.length && (
        <p class="gdr-piano">
          Nessun collegamento. Citando un'altra nota nel testo con <code>[[</code> vengono proposti i collegamenti
          possibili.
        </p>
      )}
      {sezioni.map((titolo) => {
        const suoi = gruppi.filter((g) => !titolo || g.sezione === titolo);
        if (!suoi.length) return null;
        return (
          <section key={titolo} class="gdr-tema">
            {titolo && <h3>{titolo}</h3>}
            <dl class="gdr-campi">
              {suoi.map((g) => (
                <div key={g.etichetta}>
                  <dt>{g.etichetta}</dt>
                  <dd class="gdr-riga">
                    <Gruppo p={p} path={path} legami={g.suoi} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
      {!dentro && <Citate p={p} nota={nota} />}
    </div>
  );
}

/** Le note citate nel testo e non ancora collegate, coi rapporti possibili. */
export function Citate({ p, nota, titolo = true }: { p: Nucleo; nota: Nota; titolo?: boolean }) {
  const path = nota.file.path;
  const giro = useMondo(p),
    citate = p.legami.daLegare(nota);
  const [proposti, setProposti] = useState<Map<string, Verso>>(new Map());
  useEffect(() => {
    let vivo = true;
    void p.legami
      .proposti(nota)
      .then((x) => vivo && setProposti(new Map(x.map(({ nota: n, verso }) => [n.file.path, verso]))));
    return () => {
      vivo = false;
    };
  }, [path, giro]);
  if (!citate.length) return null;
  return (
    <div class="gdr-citate">
      {titolo && <p class="gdr-piano">Citati nel testo: scegliere il legame</p>}
      {citate.map(({ nota: c, versi }) => {
        // Quello che la frase fa pensare viene per primo, in evidenza.
        const v = proposti.get(c.file.path),
          primo = v && versi.find((x) => x.relazione.id === v.relazione.id && x.inversa === v.inversa),
          altri = versi.filter((x) => x !== primo);
        return (
          <div key={c.file.path} class="gdr-riga">
            <LinkNota p={p} nota={c} da={path} />
            {primo && (
              <button
                class="mod-cta gdr-piccolo"
                title="Rapporto suggerito dal testo"
                onClick={() => void p.legami.lega(nota, c, primo)}
              >
                {primo.nome}
              </button>
            )}
            {versi.length > MOLTI && (
              <button class="gdr-piccolo" onClick={() => p.legami.scegliRelazione(nota, c)}>
                {primo ? "Altro legame" : "Scegli il tipo di legame"}
              </button>
            )}
            {(versi.length > MOLTI ? [] : altri).map((r) => (
              <button
                key={r.relazione.id + r.inversa}
                class="gdr-piccolo"
                onClick={() => void p.legami.lega(nota, c, r)}
              >
                {r.nome}
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** I nomi di altre note scritti nel testo senza link: un clic e diventano link. */
export function Nominate({ p, nota }: { p: Nucleo; nota: Nota }) {
  const giro = useMondo(p);
  const [chi, setChi] = useState<{ nota: Nota; nome: string }[]>([]);
  useEffect(() => {
    let vivo = true;
    void p.indice.nominate(nota).then((x) => vivo && setChi(x));
    return () => {
      vivo = false;
    };
  }, [nota.file.path, giro]);
  if (!chi.length) return null;
  return (
    <div class="gdr-citate">
      <p class="gdr-piano">Nominati nel testo, ancora senza link</p>
      <div class="gdr-riga">
        {chi.slice(0, MOLTI).map(({ nota: n, nome }) => (
          <button key={n.file.path} class="gdr-piccolo" onClick={() => void p.legami.linkNelTesto(nota, n, nome)}>
            <Icona nome="link" /> {nome}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Oltre, una fila di bottoni non si legge più: si sceglie da un elenco con la ricerca. */
const MOLTI = 8;
const POCHI = 4;
const PRIMI = 24;
/** I legami con la stessa etichetta. Una capitale può averne centinaia: si mostrano i primi. */
function Gruppo({ p, path, legami }: { p: Nucleo; path: string; legami: Legame[] }) {
  const [tutti, setTutti] = useState(false);
  const visti = tutti ? legami : legami.slice(0, PRIMI);
  return (
    <>
      {visti.map((l) => (
        <Pastiglia key={(l.altra?.file.path ?? l.link) + l.relazione.id} p={p} path={path} l={l} />
      ))}
      {legami.length > visti.length && (
        <button class="gdr-piccolo" onClick={() => setTutti(true)}>
          altri {legami.length - visti.length}
        </button>
      )}
    </>
  );
}
function Pastiglia({ p, path, l }: { p: Nucleo; path: string; l: Legame }) {
  return (
    <span class={`gdr-pastiglia ${l.finito ? "gdr-finito" : ""}`}>
      {l.altra ? (
        <LinkNota p={p} nota={l.altra} da={path} />
      ) : (
        <button class="gdr-lieve" onClick={() => p.finestraCrea(l.link)}>
          {l.link} (da scrivere)
        </button>
      )}
      {l.altra &&
        l.relazione.catena &&
        !l.inversa &&
        p.indice.catena(l.altra, l.relazione).map((x) => (
          <span key={x.file.path} class="gdr-piano">
            › <LinkNota p={p} nota={x} da={path} />
          </span>
        ))}
      {l.motivo && <span class="gdr-motivo">{l.motivo}</span>}
      <button
        class="gdr-x clickable-icon"
        aria-label={`${l.altra?.nome ?? l.link}: ${l.motivo ? "modifica il dettaglio" : "aggiungi ruolo, motivo o durata"}`}
        onClick={() => p.legami.chiediMotivo(l)}
      >
        <Icona nome="pencil" />
      </button>
      <button
        class="gdr-x clickable-icon"
        aria-label={`Scollega ${l.altra?.nome ?? l.link}`}
        onClick={() => void p.legami.scollega(l)}
      >
        <Icona nome="x" />
      </button>
    </span>
  );
}
