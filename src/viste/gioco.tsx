/** @file Sezione della scheda relativa al regolamento. */
import type { TFile } from "obsidian";
import { useState } from "preact/hooks";
import { conDadi } from "../cuore/catalogo";
import { aggiusta, conta, tira } from "../cuore/dadi";
import { righeGiocante } from "../cuore/giocante";
import { leggiGioco, modelloAtlas } from "../cuore/gioco";
import { rendi, rendiCompleto } from "../cuore/modelli";
import { riguarda, type Modulo } from "../cuore/modello";
import { pieno, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, Md } from "./comuni";
import { Giocante } from "./giocante";
import { Misura } from "./misura";

import { DaDove, ModificaValori, Statblock } from "./gioco-valori";

type PropsTiri = { p: Nucleo; nota: Nota; m: Modulo; dati: Dati; daAtlas: boolean };
/** Tiri previsti dal modulo per il tipo di nota, con un modificatore per il tiro successivo. */
function Tiri({ p, nota, m, dati, daAtlas }: PropsTiri) {
  const [aiuto, setAiuto] = useState(0);
  const tiri = (m.tiri[nota.tipo] ?? []).flatMap((t) => {
    const f = rendiCompleto(t.formula, dati);
    const r = t.riesce ? rendiCompleto(t.riesce, dati) : "";
    // I valori che non sono formule restano testo. Nello statblock di Atlas i dadi sono già attivi, quindi sono
    // mostrati solo i tiri con un esito.
    if (daAtlas && !m.statblockRicavato && !r && !t.gradi) return [];
    return f && r !== null && tira(f)
      ? [{ nome: t.nome, f, r, gradi: t.gradi, prova: t.gradi || !!r || f.startsWith(m.dado) }]
      : [];
  });
  if (!tiri.length) return null;
  return (
    <div class="gdr-riga">
      {tiri.map((t) => (
        <button
          key={t.nome}
          onClick={() => {
            // Il vantaggio si applica alle prove, esclusi i danni, e solo al tiro successivo.
            const x = aggiusta(t.f, t.r, t.f && t.prova ? aiuto : 0);
            p.dadi[t.gradi ? "prova" : "tira"](x.formula, `${nota.nome}: ${t.nome}`, x.condizione);
            if (t.prova) setAiuto(0);
          }}
        >
          {t.nome}{" "}
          <small>
            {conta(t.f) ? t.f.replace(/s(\d+)$/, ", da $1 in su") : t.f}
            {t.r && ` ${t.r}`}
          </small>
        </button>
      ))}
      {tiri.some((t) => t.prova) && (
        <span class="gdr-passo" title="Applicato al prossimo tiro, danni esclusi">
          <button class="gdr-x clickable-icon" aria-label="Prossimo tiro: meno" onClick={() => setAiuto(aiuto - 1)}>
            <Icona nome="minus" />
          </button>
          <input
            class="gdr-numerino"
            type="number"
            aria-label="Modificatore al prossimo tiro"
            value={aiuto}
            onChange={(e) => setAiuto(Math.trunc(Number(e.currentTarget.value)) || 0)}
          />
          <button class="gdr-x clickable-icon" aria-label="Prossimo tiro: più" onClick={() => setAiuto(aiuto + 1)}>
            <Icona nome="plus" />
          </button>
          <small class="gdr-piano">{tiri.some((t) => conta(t.f)) ? "dadi in più" : "al prossimo tiro"}</small>
        </span>
      )}
    </div>
  );
}

/** Voce del catalogo da cui provengono i numeri, o il comando per sceglierla. */
function DalCatalogo({ p, nota }: { p: Nucleo; nota: Nota }) {
  const { voce } = p.agganci.come(nota);
  if (voce)
    return (
      <span class="gdr-pastiglia">
        numeri di{" "}
        <button class="gdr-lieve gdr-nome" onClick={() => p.contenuti.consulta(voce)}>
          {voce.nome}
        </button>
        <button
          class="gdr-x clickable-icon"
          aria-label={`Rimuovi i numeri di ${voce.nome}`}
          onClick={() => void p.agganci.collega(nota, null)}
        >
          <Icona nome="x" />
        </button>
      </span>
    );
  if (!p.contenuti.voci().some((v) => p.contenuti.scambiaNumeri(v, nota.tipo))) return null;
  return (
    <button class="gdr-lieve gdr-piccolo" onClick={() => p.contenuti.chiediCome(nota)}>
      <Icona nome="link" /> Usa le statistiche del catalogo
    </button>
  );
}

/** Aggiunta di voci del catalogo a un campo che le raccoglie, come l'equipaggiamento. */
function DaRaccogliere({ p, nota, m }: { p: Nucleo; nota: Nota; m: Modulo }) {
  const raccoglie = m.raccoglie[nota.tipo];
  if (!raccoglie) return null;
  return (
    <button
      class="gdr-lieve gdr-piccolo"
      onClick={() =>
        p.contenuti.consulta(null, {
          titolo: `${raccoglie.genere} per «${nota.nome}»`,
          si: "Aggiungi",
          buona: (v) => v.genere === raccoglie.genere,
          fatto: (v) => void p.agganci.aggiungi(nota, raccoglie.campo, v.nome),
        })
      }
    >
      <Icona nome="plus" /> {raccoglie.genere} dal catalogo
    </button>
  );
}

/** Sezione del gioco: scheda del modulo, tiri e campi modificabili. */
export function Gioco({ p, path, img }: { p: Nucleo; path: string; img: TFile | null }) {
  const [apri, setApri] = useState(p.schermo.aperte.has(path));
  const nota = p.indice.nota(path)!,
    m = p.config.modulo,
    { valori: dati, mano } = p.agganci.di(nota),
    // Un valore esistente resta visibile dopo un cambio di genere.
    campi = m?.campi[nota.tipo]?.filter((c) => riguarda(c, [testo(nota.fm.genere)]) || pieno(dati[c.chiave]));
  if (!m || !campi?.length) return null;

  const diAtlas = !!modelloAtlas(nota.fm, m, nota.tipo),
    // Lo statblock è creato su richiesta; prima ne è mostrata una descrizione.
    scritta =
      Object.values(dati).some(pieno) && (!diAtlas || Object.values(leggiGioco(nota.fm, m, nota.tipo)).some(pieno)),
    // Statblock disegnato nella scheda.
    nellaScheda = p.atlas.nellaScheda(nota),
    // Su desktop lo statblock è mostrato da Atlas in cima alla nota e non è ripetuto.
    inCima = nota.fm.statblock === true && diAtlas && !!p.atlas.api,
    giocante = nota.fm.genere === "giocante" && righeGiocante(m.regole).length > 0,
    scheda = m.schede[nota.tipo];
  const scrivi = (chiave: string, v: unknown) => void p.agganci.aMano(nota, chiave, v);
  const cambia = () => {
    if (apri) p.schermo.aperte.delete(path);
    else p.schermo.aperte.add(path);
    setApri(!apri);
  };
  // Con Atlas i valori sono modificati nello statblock; il modulo del plugin è usato in sua assenza.
  const comincia = () => (diAtlas && p.atlas.api?.statblocks?.sheet ? void p.agganci.scrivi(nota) : cambia());

  const daCatalogo = <DalCatalogo p={p} nota={nota} />,
    daRaccogliere = <DaRaccogliere p={p} nota={nota} m={m} />,
    tiri = <Tiri p={p} nota={nota} m={m} dati={dati} daAtlas={inCima} />,
    sua = giocante && <Giocante p={p} nota={nota} m={m} campi={campi} dati={dati} scrivi={scrivi} />,
    provenienza = (
      <>
        {!giocante && <Misura p={p} nota={nota} m={m} dati={dati} />}
        <DaDove p={p} nota={nota} m={m} />
      </>
    );
  const daCominciare = !scritta && !apri && !nellaScheda;
  if (daCominciare && !giocante)
    return (
      <div class="gdr-riga">
        <button class="gdr-lieve gdr-piccolo" onClick={comincia}>
          <Icona nome="plus" /> Dati di {m.nome}
        </button>
        {daCatalogo}
        {daRaccogliere}
        {provenienza}
      </div>
    );
  return (
    <div class="gdr-gioco">
      <div class="gdr-testa">
        <b>{m.nome}</b>
        {daCatalogo}
        {!nellaScheda && daRaccogliere}
        {!nellaScheda && !daCominciare && (
          <button class="gdr-lieve" onClick={cambia}>
            {apri ? "Fatto" : "Modifica"}
          </button>
        )}
      </div>
      {(nellaScheda || !apri) && sua}
      {provenienza}
      {/* Per i personaggi giocanti i campi sono subito disponibili e lo statblock è creato al primo valore. */}
      {daCominciare ? null : nellaScheda ? (
        <Statblock key={path} p={p} nota={nota} img={img} />
      ) : apri ? (
        <ModificaValori p={p} campi={campi} dati={dati} mano={mano} scrivi={scrivi} />
      ) : inCima ? (
        <p class="gdr-piano">I valori sono nello statblock all'inizio della nota, modificabili anche da lì.</p>
      ) : scheda ? (
        <Md p={p} testo={conDadi(rendi(scheda, dati), m.dado)} path={path} />
      ) : (
        <p>
          {campi
            .filter((c) => pieno(dati[c.chiave]))
            .map((c) => `${c.etichetta}: ${testo(dati[c.chiave])}`)
            .join(" · ")}
        </p>
      )}
      {!daCominciare && (nellaScheda || !apri) && tiri}
    </div>
  );
}
