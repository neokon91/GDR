/** @file Gestione del mondo: filtri salvati e controlli sulle note. */
import { useEffect, useState } from "preact/hooks";
import type { IdTipo } from "../cuore/entita";
import type { Filtro } from "../cuore/filtro";
import { FinestraConflitto } from "../finestre/conflitto";
import { eVoce, ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import { type Scelta } from "../servizi/gestione";
import type { Nota } from "../servizi/indice";
import type { Copia } from "../servizi/integrita";
import { Icona } from "./comuni";
import { ComponiFiltro, quanteNote, TabellaFiltro } from "./filtrate";
import { Citate } from "./legami";
import { PRIME } from "./gestione-elenco";

/** Filtro, risultati ed esportazione in una nota. */
export function Filtrate({ p, nome, vai }: { p: Nucleo; nome: string; vai: (s: Scelta) => void }) {
  const { elenchi, gestione } = p,
    salvato = elenchi.salvati.find((x) => x.nome === nome)?.filtro;
  const [f, setF] = useState<Filtro>(() => gestione.bozze.get(nome) ?? salvato ?? elenchi.nuovo("personaggio")),
    [comeSiChiama, setNome] = useState(nome);
  const cambia = (x: Filtro) => {
    gestione.bozze.set(nome, x);
    setF(x);
  };
  const diverso = !salvato || JSON.stringify(salvato) !== JSON.stringify(f) || comeSiChiama.trim() !== nome;
  const salva = async () => {
    const nuovo = comeSiChiama.trim();
    if (!nuovo) return;
    if (nome && nuovo !== nome) await elenchi.togli(nome);
    await elenchi.salva(nuovo, f);
    gestione.bozze.delete(nome);
    vai({ che: "filtro", nome: nuovo });
  };
  return (
    <section class="gdr-colonna-note" aria-label={nome || "Nuovo filtro"}>
      <h2>{nome || "Nuovo filtro"}</h2>
      <ComponiFiltro p={p} filtro={f} cambia={cambia} />
      <form
        class="gdr-riga"
        onSubmit={(e) => {
          e.preventDefault();
          void salva();
        }}
      >
        <input
          type="text"
          aria-label="Nome del filtro"
          placeholder="Nome, per ritrovarlo"
          value={comeSiChiama}
          onInput={(e) => setNome(e.currentTarget.value)}
        />
        <button type="submit" class="gdr-piccolo" disabled={!diverso || !comeSiChiama.trim()}>
          Salva il filtro
        </button>
        <button
          type="button"
          class="gdr-piccolo"
          onClick={() =>
            new ScegliNota(p, new Set(p.config.modello.tipi.map((t) => t.id)), "", (n) => {
              if (typeof n !== "string" && !eVoce(n)) void elenchi.inserisci(n.file, f);
            }).open()
          }
        >
          <Icona nome="file-plus-2" /> Inserisci in una nota
        </button>
        {nome && (
          <button
            type="button"
            class="gdr-lieve gdr-piccolo"
            onClick={() => {
              gestione.bozze.delete(nome);
              void elenchi.togli(nome).then(() => vai({ che: "tutte" }));
            }}
          >
            Elimina
          </button>
        )}
      </form>
      <p class="gdr-piano" aria-live="polite">
        {quanteNote(p, f, elenchi.note(f).length)}
      </p>
      <TabellaFiltro p={p} filtro={f} cambia={cambia} />
    </section>
  );
}

/** Nomi citati privi di nota. */
export function Nominate({ p, nomi, apri }: { p: Nucleo; nomi: string[]; apri: (path: string) => void }) {
  return (
    <section class="gdr-colonna-note" aria-label="Nominate, da creare">
      <h2>Nominate, da creare</h2>
      <p class="gdr-piano">Collegamenti presenti nei testi, senza una nota corrispondente.</p>
      <ul class="gdr-righe-gestione">
        {nomi.map((n) => (
          <li key={n}>
            <b>{n}</b>
            <select
              class="dropdown"
              aria-label={`Crea ${n} come`}
              value=""
              onChange={(e) => {
                const id = e.currentTarget.value as IdTipo;
                void p.note.crea(id, n).then((f) => {
                  if (!f) return;
                  p.gestione.scelta = { che: "tipo", id };
                  apri(f.path);
                });
              }}
            >
              <option value="">crea come…</option>
              {p.gestione.tipi().map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Note con proprietà non leggibili, escluse dal mondo. */
export function Rotte({ p }: { p: Nucleo }) {
  return (
    <section class="gdr-colonna-note" aria-label="Proprietà illeggibili">
      <h2>Proprietà illeggibili</h2>
      <p class="gdr-piano">
        Le proprietà di queste note contengono un errore di scrittura. Finché non è corretto, le note non compaiono nel
        mondo; il loro testo è intatto.
      </p>
      {p.integrita.rotte.map((r) => (
        <div key={r.file.path} class="gdr-riga">
          <strong>{r.file.basename}</strong>
          <span>
            riga {r.riga}: {r.motivo}
          </span>
          {r.corretta && (
            <button class="mod-cta gdr-piccolo" onClick={() => void p.integrita.correggi(r.file)}>
              Correggi
            </button>
          )}
          {(["prima", "seconda"] as const).map(
            (v, i) =>
              r.versioni[i] !== undefined && (
                <button key={v} class="gdr-piccolo" onClick={() => void p.integrita.correggi(r.file, v)}>
                  Tieni «{r.versioni[i].slice(0, 40) || "niente"}»
                </button>
              ),
          )}
          <button class="gdr-piccolo" onClick={() => void p.integrita.apriTesto(r.file, r.riga)}>
            Apri il testo
          </button>
        </div>
      ))}
    </section>
  );
}
export function Copie({ p, copie }: { p: Nucleo; copie: Copia[] }) {
  return (
    <section class="gdr-colonna-note" aria-label="Copie in conflitto">
      <h2>Copie in conflitto</h2>
      <p class="gdr-piano">
        La stessa nota è stata modificata su due dispositivi e la sincronizzazione ne ha conservate entrambe le
        versioni. Le copie non fanno parte del mondo finché non si sceglie quale tenere.
      </p>
      {copie.map((c) => (
        <div key={c.copia.path} class="gdr-riga">
          <strong>{c.originale.basename}</strong>
          <small>{c.copia.basename}</small>
          <button class="mod-cta gdr-piccolo" onClick={() => new FinestraConflitto(p, c).open()}>
            Confronta
          </button>
        </div>
      ))}
    </section>
  );
}

/** Citazioni prive di relazione, da completare in sequenza. */
export function DaCollegare({ p, note, apri }: { p: Nucleo; note: Nota[]; apri: (path: string) => void }) {
  const [quante, setQuante] = useState(PRIME),
    [proposti, setProposti] = useState(0);
  const viste = note.slice(0, quante);
  useEffect(() => {
    let vivo = true;
    void Promise.all(viste.map((n) => p.legami.proposti(n))).then((x) => vivo && setProposti(x.flat().length));
    return () => {
      vivo = false;
    };
  }, [note, quante]);
  return (
    <section class="gdr-colonna-note" aria-label="Citate, da collegare">
      <h2>Citate, da collegare</h2>
      <p class="gdr-piano">
        Note che ne citano altre nel testo, senza una relazione. Il legame scelto vale anche nella direzione opposta. In
        evidenza quello suggerito dal testo.
      </p>
      {proposti > 0 && (
        <button class="gdr-inizio" onClick={() => void p.legami.accettaProposti(viste)}>
          <Icona nome="check-check" /> Applica i legami in evidenza <small>{proposti}</small>
        </button>
      )}
      {viste.map((n) => (
        <section key={n.file.path}>
          <h3>
            <button
              class="gdr-lieve"
              onClick={() => {
                p.gestione.scelta = { che: "tipo", id: n.tipo };
                apri(n.file.path);
              }}
            >
              <Icona nome={p.config.tipo(n.tipo)?.icona ?? "file"} /> {n.nome}
            </button>
          </h3>
          <Citate p={p} nota={n} titolo={false} />
        </section>
      ))}
      {note.length > quante && (
        <button class="gdr-lieve" onClick={() => setQuante(quante + PRIME)}>
          Mostra altre {Math.min(PRIME, note.length - quante)}
        </button>
      )}
    </section>
  );
}
