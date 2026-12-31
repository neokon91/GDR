/** @file Preparazione di uno scontro. */
import { azioniDi } from "../cuore/azioni";
import { FinestraAzioni } from "../finestre/azioni";
import type Nucleo from "../main";
import { destinazione } from "../cuore/modello";
import { cambiaQuanti, combattenti, type Combattente } from "../cuore/scontro";
import { nonCePiu } from "../cuore/conseguenze";
import { numero, testo, type Dati } from "../cuore/valori";
import { Campi } from "./campi";
import { ChiArriva } from "./chi-arriva";
import { Turni } from "./turni";
import { Legami } from "./legami";
import { scritto } from "./lettura";
import { Mappa } from "./mappa";
import { Difficolta, DopoLoScontro } from "./sfida";
import { Aggiungi, BloccoRotto, Icona, LinkNota, Md, PuntiFerita, useMondo, AltreAzioni, Sezione } from "./comuni";

type Cambia = Parameters<Nucleo["note"]["cambiaBlocco"]>[2];

/** Uno scontro preparato: chi c'è e quanti. Si gioca in Atlas, dove ognuno diventa un token coi suoi numeri. */
export function Scontro({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  if (errore) return <BloccoRotto errore={errore} />;
  const cc = combattenti(dati),
    gruppo = p.indice.gruppo(),
    nota = p.indice.nota(path),
    tipo = nota && p.config.tipo(nota.tipo);
  const luogo = nota && p.indice.legami(nota).find((l) => l.relazione.id === "si_trova_in" && !l.inversa)?.altra;
  const interi = cc.map((c) => Number(c.quanti)),
    totale = interi.reduce((a, b) => a + b, 0);
  const quanti = totale > 0 ? `${totale} ${totale === 1 ? "partecipante" : "partecipanti"}` : "";
  const cambia = (fn: Cambia) => void p.note.cambiaBlocco(path, "scontro", fn);
  return (
    <div class="gdr gdr-scontro" style={{ "--gdr-tinta": "var(--color-red)" }}>
      <header class="gdr-testata gdr-testa">
        <span class="gdr-tipo-nota">
          <Icona nome="swords" /> Scontro
          {luogo && <LinkNota p={p} nota={luogo} da={path} />}
          {quanti && <small>{quanti}</small>}
        </span>
        {p.atlas.api && cc.length > 0 && (
          <button class="mod-cta" onClick={() => void p.atlas.scontro(path, cc)}>
            <Icona nome="swords" /> Porta in Atlas
          </button>
        )}
      </header>
      <Turni p={p} path={path} cc={cc} dati={dati} />
      <div class="gdr-testa">
        <h2 class="gdr-titolo">Partecipanti</h2>
        <AltreAzioni
          voci={[
            {
              icona: "user-plus",
              titolo: "Aggiungi dal mondo",
              sotto: "Personaggi e creature già nelle note",
              fai: () => p.scontri.scegliChi(path),
            },
            ...(p.contenuti.voci().length
              ? [
                  {
                    icona: "book-open",
                    titolo: "Aggiungi dal catalogo",
                    sotto: "Mostri con le loro statistiche",
                    fai: () => p.contenuti.consulta(),
                  },
                ]
              : []),
            ...(p.atlas.api && gruppo.length
              ? [
                  {
                    icona: "users",
                    titolo: "Porta il gruppo in Atlas",
                    sotto: "I token dei personaggi",
                    fai: () => void p.atlas.gruppo(gruppo),
                  },
                ]
              : []),
            ...(nota && !nota.fm.mappa
              ? [
                  {
                    icona: "map",
                    titolo: "Scegli la mappa",
                    sotto: luogo?.fm.mappa ? `Senza, si usa quella di ${luogo.nome}` : "Su cui si svolge lo scontro",
                    fai: () => p.note.scegliMappa(nota.file),
                  },
                ]
              : []),
          ]}
        />
      </div>
      {cc.map((c) => (
        <Riga key={c.i} p={p} path={path} c={c} cambia={cambia} />
      ))}
      {!cc.length && (
        <p class="gdr-piano">
          Nessun partecipante. Indicare un nome, <code>3 goblin</code> per tre, <code>2d4 goblin</code> per una quantità
          casuale.
        </p>
      )}
      <Aggiungi
        p={p}
        id={path + "combattenti"}
        etichetta="Aggiungi: es. 3 goblin"
        fatto={(t) => void p.scontri.schieraScritto(path, t)}
        simili={(t) => p.scontri.simili(t)}
      />
      <ChiArriva p={p} path={path} luogo={luogo ?? null} />
      <Difficolta p={p} path={path} cc={cc} />
      <DopoLoScontro p={p} path={path} dati={dati} />
      {nota && tipo && (
        <Sezione p={p} titolo="Obiettivi, scena ed esito" chiusa={!tipo.campi.some((c) => scritto(c, nota.fm))}>
          <Campi p={p} nota={nota} tipo={tipo} />
        </Sezione>
      )}
      <Mappa p={p} path={path} />
      <Legami p={p} path={path} senza={["partecipa"]} />
    </div>
  );
}

function Riga({ p, path, c, cambia }: { p: Nucleo; path: string; c: Combattente; cambia: (fn: Cambia) => void }) {
  const voce = c.voce ? p.contenuti.voce(c.voce) : null;
  // Un nome che non è nessuno non ha numeri: si propone chi gli somiglia.
  const forse = voce || c.nota ? [] : p.scontri.simili(c.quanti === "1" ? c.nome : `${c.nome} x${c.quanti}`);
  // Con Atlas si gioca lì, dal token. Senza, sul telefono, le azioni si aprono da qui.
  const suaNota = c.nota ? p.indice.nota(p.note.risolvi(c.nota, path)?.path ?? "") : null,
    numeri = p.atlas.api ? {} : (voce?.gioco ?? (suaNota ? p.qui.numeri(suaNota) : {})),
    gioca = azioniDi(numeri).length > 0;
  const conta = /^\d+$/.test(c.quanti);
  // Senza Atlas i punti ferita di ognuno si tengono qui: con Atlas sono del suo token.
  const max = p.atlas.api || !conta ? undefined : numero(numeri.pf_max ?? numeri.pf),
    segna = (k: number, poi: number) =>
      cambia((d) => {
        const tutti = Array.from({ length: Number(c.quanti) }, (_, j) => (j === k ? poi : (c.pf[j] ?? max)));
        d.setIn(["combattenti", c.i, "pf"], d.createNode(tutti, { flow: true }));
      });
  const passo = (di: 1 | -1) => cambia((d) => d.setIn(["combattenti", c.i, "quanti"], cambiaQuanti(c.quanti, di)));
  return (
    <div class="gdr-combattente">
      <div class="gdr-quanti">
        {conta && (
          <button
            class="gdr-x clickable-icon"
            aria-label={`${c.nome}: uno in meno`}
            disabled={c.quanti === "1"}
            onClick={() => passo(-1)}
          >
            <Icona nome="minus" />
          </button>
        )}
        <b>{c.quanti}</b>
        {conta && (
          <button class="gdr-x clickable-icon" aria-label={`${c.nome}: uno in più`} onClick={() => passo(1)}>
            <Icona nome="plus" />
          </button>
        )}
      </div>
      <div class="gdr-chi">
        {voce ? (
          <button class="gdr-lieve gdr-nome" onClick={() => p.contenuti.consulta(voce)}>
            {c.nome}
          </button>
        ) : (
          <Md
            p={p}
            testo={
              !c.nota ? c.nome : destinazione(c.nota) === c.nome ? c.nota : `[[${destinazione(c.nota)}|${c.nome}]]`
            }
            path={path}
          />
        )}
        {suaNota && nonCePiu(suaNota.fm.stato) && <small class="gdr-errore">{testo(suaNota.fm.stato)}</small>}
        {!voce && !c.nota && (
          <button
            class="gdr-lieve gdr-piccolo gdr-inizio"
            title="Crea una nota con le statistiche, usate da Atlas per il token"
            onClick={() => p.scontri.nasce(path, c)}
          >
            <Icona nome="file-plus" /> Crea la creatura
          </button>
        )}
        {forse.length > 0 && (
          <span class="gdr-riga gdr-simili">
            <span class="gdr-piano">Simili:</span>
            {forse.map((x) => (
              <button key={x} class="gdr-lieve gdr-piccolo" onClick={() => void p.scontri.sostituisci(path, c.i, x)}>
                {x}
              </button>
            ))}
          </span>
        )}
      </div>
      {gioca && (
        <button
          class="gdr-piccolo"
          aria-label={`${c.nome}: azioni`}
          onClick={() => new FinestraAzioni(p, c.nome, numeri, path).open()}
        >
          <Icona nome="swords" /> Azioni
        </button>
      )}
      <button
        class="gdr-x clickable-icon"
        aria-label={`Rimuovi ${c.nome}`}
        onClick={() =>
          cambia((d) => {
            d.deleteIn(["combattenti", c.i]);
          })
        }
      >
        <Icona nome="x" />
      </button>
      {max !== undefined && (
        <div class="gdr-riga gdr-feriti">
          {Array.from({ length: Number(c.quanti) }, (_, k) => {
            const nome = c.quanti === "1" ? c.nome : `${c.nome} ${k + 1}`,
              ora = c.pf[k] ?? max;
            return (
              <label key={k} class={ora ? "" : "gdr-caduto"}>
                <span>{c.quanti === "1" ? "PF" : `n. ${k + 1}`}</span>
                <PuntiFerita nome={nome} adesso={ora} max={max} scrivi={(poi) => segna(k, poi)} />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
