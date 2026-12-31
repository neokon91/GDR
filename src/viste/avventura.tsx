/** @file Pannello di gestione di un'avventura. */
import { useState } from "preact/hooks";
import { giaDetto } from "../cuore/avventure";
import { leggiRighe } from "../cuore/meccaniche";
import { leggibile } from "../cuore/modello";
import { testo } from "../cuore/valori";
import { FinestraCondividi } from "../finestre/pacco";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Aggiungi, ConLink, Icona, LinkNota, AltreAzioni } from "./comuni";

/** Le sessioni in vista: quelle di una campagna lunga spingerebbero giù tutto il resto. */
const ULTIME = 4;
/** Che cosa lascia dietro di sé quello che è appena finito: si legge al tavolo, e può diventare un fatto del mondo. */
export function Effetto(props: { p: Nucleo; nota: Nota; frase: string; note?: unknown; annota?: (t: string) => void }) {
  const { p, nota, frase, note, annota } = props,
    nati = p.avventure.nati(nota);
  if (!frase && !nati.length) return null;
  return (
    <div class="gdr-bottino">
      {frase && (
        <p>
          <ConLink p={p} testo={frase} da={nota.file.path} />
        </p>
      )}
      <div class="gdr-riga">
        {frase && annota && !giaDetto(note, frase) && (
          <button class="gdr-piccolo" onClick={() => annota(frase)}>
            <Icona nome="pencil-line" /> Aggiungi agli appunti
          </button>
        )}
        {nati.length ? (
          <span>
            <small>Ne è nato</small>{" "}
            {nati.map((n) => (
              <LinkNota key={n.file.path} p={p} nota={n} da={nota.file.path} />
            ))}
          </span>
        ) : (
          <button
            class="gdr-piccolo"
            title="Una nota nella storia del mondo, con la data di oggi e legata a questa"
            onClick={() => void p.avventure.neNasce(nota, frase)}
          >
            <Icona nome="flame" /> Crea un evento
          </button>
        )}
      </div>
    </div>
  );
}

/** Nella nota di un'avventura: a che punto è, le sue missioni, le sessioni giocate, e come finisce. */
export function PannelloAvventura({ p, nota }: { p: Nucleo; nota: Nota }) {
  const [chiude, setChiude] = useState(false);
  const { avventure, config } = p,
    missioni = avventure.missioni(nota),
    sessioni = avventure.sessioni(nota),
    stato = testo(nota.fm.stato),
    finita = avventure.finita(nota),
    detto = config.tipo("missione")?.campi.find((c) => c.chiave === "status"),
    finali = leggiRighe(nota.fm.finali).map((r) => r.testo);
  const concludi = (esito: string) => {
    setChiude(false);
    void avventure.concludi(nota, esito);
  };
  const elenco = (nn: Nota[]) => (
    <ul class="gdr-cronologia">
      {nn.map((n) => (
        <li key={n.file.path}>
          <LinkNota p={p} nota={n} da={nota.file.path} />
          <small>{testo(n.fm.quando)}</small>
        </li>
      ))}
    </ul>
  );
  const altre = (
    <AltreAzioni
      voci={[
        {
          icona: "printer",
          titolo: "Stampa l'avventura",
          sotto: "Storia, missioni, avversari, luoghi e finali. Contiene i segreti",
          fai: () => void p.riepiloghi.avventura(nota),
        },
        {
          icona: "share-2",
          titolo: "Condividi con un master",
          sotto: "Un file con l'avventura e le sue note, da aprire in un altro vault",
          fai: () => new FinestraCondividi(p, nota).open(),
        },
      ]}
    />
  );
  return (
    <section class="gdr-meccanica">
      {avventure.giocata(nota) && !chiude && (
        <p>
          {avventure.daChiudere(nota) ? "Tutte le missioni sono concluse" : "Tutte le scene sono state giocate"}. Qual è
          l'esito dell'avventura?
        </p>
      )}
      {(missioni.length > 0 || sessioni.length > 0) && (
        <div class="gdr-fianco">
          {missioni.length > 0 && (
            <div>
              <h3>Missioni</h3>
              <ul class="gdr-cronologia">
                {missioni.map((n) => (
                  <li key={n.file.path}>
                    <LinkNota p={p} nota={n} da={nota.file.path} />
                    <small>{detto && leggibile(detto, n.fm.status)}</small>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sessioni.length > 0 && (
            <div>
              <h3>Sessioni</h3>
              {elenco(sessioni.slice(-ULTIME).reverse())}
              {sessioni.length > ULTIME && (
                <details>
                  <summary>Precedenti ({sessioni.length - ULTIME})</summary>
                  {elenco(sessioni.slice(0, -ULTIME).reverse())}
                </details>
              )}
            </div>
          )}
        </div>
      )}
      {chiude ? (
        <>
          <p>Esito dell'avventura</p>
          <div class="gdr-riga">
            {finali.map((f) => (
              <button key={f} onClick={() => concludi(f)}>
                {f}
              </button>
            ))}
          </div>
          <Aggiungi
            p={p}
            id={`${nota.file.path}#esito`}
            etichetta={finali.length ? "Altro esito" : "Es. il faro è di nuovo acceso"}
            fatto={concludi}
          />
          <div class="gdr-riga">
            <button class="gdr-lieve gdr-piccolo" onClick={() => setChiude(false)}>
              Annulla
            </button>
            <button
              class="gdr-lieve gdr-piccolo"
              onClick={() => {
                setChiude(false);
                void avventure.concludi(nota, "", "abbandonata");
              }}
            >
              Segna come abbandonata
            </button>
          </div>
        </>
      ) : (
        !finita && (
          <div class="gdr-riga">
            {stato !== "in corso" && (
              <button class="mod-cta" onClick={() => void avventure.comincia(nota)}>
                <Icona nome="play" /> Comincia l'avventura
              </button>
            )}
            {stato === "in corso" && (
              <>
                <button onClick={() => void p.sessioni.nuova(undefined, nota)}>
                  <Icona nome="dices" /> Nuova sessione
                </button>
                <button class={avventure.daChiudere(nota) ? "mod-cta" : ""} onClick={() => setChiude(true)}>
                  <Icona nome="flag" /> Concludi
                </button>
              </>
            )}
            {altre}
          </div>
        )
      )}
      {finita && altre}
      {finita && (
        <Effetto
          p={p}
          nota={nota}
          frase={stato === "abbandonata" ? testo(nota.fm.conseguenza) : testo(nota.fm.esito)}
        />
      )}
    </section>
  );
}

/** Nella Home: l'avventura in corso e a che punto è. */
export function InCorso({ p }: { p: Nucleo }) {
  const tutte = p.avventure.inCorso();
  if (!tutte.length) return null;
  return (
    <ul class="gdr-cronologia">
      {tutte.map((n) => (
        <li key={n.file.path}>
          <LinkNota p={p} nota={n} />
          <small>
            {p.avventure.daChiudere(n)
              ? "missioni concluse: esito da indicare"
              : p.avventure.giocata(n)
                ? "scene concluse: esito da indicare"
                : p.avventure.punto(n) || "in corso"}
          </small>
        </li>
      ))}
    </ul>
  );
}
