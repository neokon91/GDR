/** @file Pannello del gruppo. */
import { useState } from "preact/hooks";
import { piano } from "../cuore/catalogo";
import { numero, testo, type Dati } from "../cuore/valori";
import { FinestraCreazione } from "../finestre/creazione";
import { FinestraNumeri } from "../finestre/numeri";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { RegoleAlTavolo } from "./aggiunte";
import { CassaDelGruppo } from "./cassa";
import { CompagniDelGruppo, scegliCompagno } from "./compagni";
import { Aggiungi, AltreAzioni, Icona, LinkNota, Sezione } from "./comuni";
import { Livello } from "./livello";
import { Volto } from "./volto";

/** Membro del gruppo e relativo stato. */
/** Formato: «Nano, Chierico 3». */
export const classeELivello = (g: Dati): string =>
  [
    testo(g.specie),
    testo(g.classe)
      ? `${testo(g.classe)} ${testo(g.livello)}`.trim()
      : testo(g.livello) && `livello ${testo(g.livello)}`,
  ]
    .filter(Boolean)
    .join(", ");

function Compagno({ p, nota }: { p: Nucleo; nota: Nota }) {
  const g = p.qui.numeri(nota),
    pf = numero(g.pf),
    massimo = numero(g.pf_max),
    resta = pf !== undefined && massimo ? Math.max(0, Math.min(1, pf / massimo)) : null,
    chi = classeELivello(g);
  return (
    <div class="gdr-compagno">
      <Volto p={p} nota={nota} />
      <div>
        <LinkNota p={p} nota={nota} />
        {chi && <small>{chi}</small>}
        {resta !== null && (
          <span class="gdr-vita" title={`${pf} punti ferita su ${massimo}`}>
            <i style={{ width: `${resta * 100}%` }} class={resta <= 0.5 ? "gdr-ferito" : ""} />
            <small>
              {pf}/{massimo}
            </small>
          </span>
        )}
      </div>
    </div>
  );
}
/** Personaggi giocanti e note con un atteggiamento verso il gruppo. */
export function Gruppo({ p }: { p: Nucleo }) {
  const gruppo = p.indice.gruppo(),
    [nuovo, setNuovo] = useState(false);
  const entra = async (nome: string) => {
    const gia = p.indice.diTipo("personaggio").find((n) => piano(n.nome) === piano(nome));
    const file = gia ? gia.file : await p.note.crea("personaggio", nome);
    if (file)
      await p.note.cambiaFm(file, (fm) => {
        fm.genere = "giocante";
        if (!fm.campagna) Object.assign(fm, p.campagne.allaNascita("", "giocante"));
      });
  };
  return (
    <Sezione
      p={p}
      titolo="Il gruppo"
      azioni={
        gruppo.length > 0 && (
          <AltreAzioni
            voci={[
              {
                icona: "plus",
                titolo: "Aggiungi solo il nome",
                sotto: "La scheda si compila in seguito",
                attiva: nuovo,
                fai: () => setNuovo(!nuovo),
              },
              {
                icona: "handshake",
                titolo: "Aggiungi un compagno",
                sotto: "Un PNG o una creatura che viaggia con il gruppo",
                fai: () => scegliCompagno(p),
              },
              ...(p.config.modulo?.regole.giocante.righe.length
                ? [
                    {
                      icona: "table",
                      titolo: "Numeri del gruppo",
                      sotto: "Le statistiche di tutti in una tabella",
                      fai: () => new FinestraNumeri(p).open(),
                    },
                  ]
                : []),
            ]}
          />
        )
      }
    >
      {gruppo.length > 0 && (
        <div class="gdr-compagni">
          {gruppo.map((n) => (
            <Compagno key={n.file.path} p={p} nota={n} />
          ))}
        </div>
      )}
      <CompagniDelGruppo p={p} />
      <Livello p={p} chi={gruppo} />
      {gruppo.length > 0 && !nuovo && (
        <button class="gdr-lieve gdr-piccolo" onClick={() => new FinestraCreazione(p).open()}>
          <Icona nome="user-plus" /> Aggiungi un personaggio
        </button>
      )}
      {gruppo.length > 0 && <CassaDelGruppo p={p} />}
      {gruppo.length > 0 && <RegoleAlTavolo p={p} />}
      {(!gruppo.length || nuovo) && (
        <Aggiungi p={p} id="gruppo" etichetta="Nome del personaggio" fatto={(t) => void entra(t)} />
      )}
      {!gruppo.length && (
        <button class="gdr-piccolo" onClick={() => new FinestraCreazione(p).open()}>
          <Icona nome="user-plus" /> Creazione guidata
        </button>
      )}
      {p.indice.versoIlGruppo().map(({ come, note }) => (
        <div key={come} class="gdr-riga">
          <span class="gdr-piano">{come}</span>
          {note.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} />
          ))}
        </div>
      ))}
    </Sezione>
  );
}
