/** @file Sezione della scheda relativa al regolamento. */
import type { TFile } from "obsidian";
import { useEffect, useRef, useState } from "preact/hooks";
import { conDadi } from "../cuore/catalogo";
import { aggiusta, conta, tira } from "../cuore/dadi";
import { leggiGioco, modelloAtlas } from "../cuore/gioco";
import { rendi, rendiCompleto } from "../cuore/modelli";
import { oggetto, pieno, testo, type Dati } from "../cuore/valori";
import { pezzi } from "../cuore/agganci";
import { Conferma } from "../finestre/conferma";
import type { Origine } from "../servizi/agganci";
import type { StatblockAtlas } from "../servizi/atlas";
import type { Nota } from "../servizi/indice";
import { leggibile, riguarda, type Campo, type Modulo } from "../cuore/modello";
import type Nucleo from "../main";
import { righeGiocante } from "../cuore/giocante";
import { CampoNota } from "./campo";
import { Giocante } from "./giocante";
import { Icona, LinkNota, Md } from "./comuni";
import { Misura } from "./misura";

/** Le coppie qui si leggono; si modificano nello statblock di Atlas. */
const scrivibile = (c: Campo) => c.tipo !== "coppie";

/** La parte del gioco: la scheda del modulo, i tiri, e i campi quando si modifica. */
export function Gioco({ p, path, img }: { p: Nucleo; path: string; img: TFile | null }) {
  const [apri, setApri] = useState(p.schermo.aperte.has(path)),
    [aiuto, setAiuto] = useState(0);
  const nota = p.indice.nota(path)!,
    m = p.config.modulo,
    dalMondo = p.agganci.di(nota),
    // Un valore già scritto resta, anche se il genere dell'oggetto è cambiato.
    scritti = dalMondo.valori,
    campi = m?.campi[nota.tipo]?.filter((c) => riguarda(c, [testo(nota.fm.genere)]) || pieno(scritti[c.chiave]));
  if (!m || !campi?.length) return null;
  const dati = scritti,
    statblock = !!modelloAtlas(nota.fm, m, nota.tipo),
    // Uno statblock comincia quando lo si chiede: finché non c'è, si dice solo che cosa ci entrerebbe.
    scritta =
      Object.values(dati).some(pieno) && (!statblock || Object.values(leggiGioco(nota.fm, m, nota.tipo)).some(pieno)),
    scheda = m.schede[nota.tipo];
  const scrivi = (chiave: string, v: unknown) => p.agganci.aMano(nota, chiave, v);
  // Con Atlas i numeri si scrivono nel suo statblock, qui dentro: il nostro modulo serve dove Atlas non c'è.
  const { mano } = dalMondo;
  const nostro = p.atlas.nellaScheda(nota);
  const sulCampo = !!modelloAtlas(nota.fm, m, nota.tipo) && !!p.atlas.api?.statblocks?.sheet;
  const comincia = () => {
    if (sulCampo) void p.agganci.scrivi(nota);
    else cambia();
  };
  const come = p.agganci.come(nota);
  const daCatalogo = come.voce ? (
    <span class="gdr-pastiglia">
      numeri di{" "}
      <button class="gdr-lieve gdr-nome" onClick={() => p.contenuti.consulta(come.voce)}>
        {come.voce.nome}
      </button>
      <button
        class="gdr-x clickable-icon"
        aria-label={`Rimuovi i numeri di ${come.voce.nome}`}
        onClick={() => void p.agganci.collega(nota, null)}
      >
        <Icona nome="x" />
      </button>
    </span>
  ) : (
    p.contenuti.voci().some((v) => p.contenuti.scambiaNumeri(v, nota.tipo)) && (
      <button class="gdr-lieve gdr-piccolo" onClick={() => p.contenuti.chiediCome(nota)}>
        <Icona nome="link" /> Usa le statistiche del catalogo
      </button>
    )
  );
  const raccoglie = m.raccoglie[nota.tipo];
  const daRaccogliere = raccoglie && (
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
  const giocante = nota.fm.genere === "giocante" && righeGiocante(m.regole).length > 0;
  const provenienza = (
    <>
      {!giocante && <Misura p={p} nota={nota} m={m} dati={dati} />}
      <DaDove p={p} nota={nota} m={m} />
    </>
  );
  const cambia = () => {
    if (apri) p.schermo.aperte.delete(path);
    else p.schermo.aperte.add(path);
    setApri(!apri);
  };
  const sua = giocante && <Giocante p={p} nota={nota} m={m} campi={campi} dati={dati} scrivi={scrivi} />;
  // Chi gioca ha subito le caselle da riempire: lo statblock compare col primo valore scritto.
  if (giocante && !scritta && !apri && !nostro)
    return (
      <div class="gdr-gioco">
        <div class="gdr-testa">
          <b>{m.nome}</b>
          {daCatalogo}
          {daRaccogliere}
        </div>
        {sua}
        {provenienza}
      </div>
    );
  if (!scritta && !apri && !nostro)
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
  // Sul computer lo statblock lo disegna Atlas, in cima alla nota: ripeterlo qui sarebbe solo rumore.
  const daAtlas = nota.fm.statblock === true && !!modelloAtlas(nota.fm, m, nota.tipo) && !!p.atlas.api;
  const tiri = (m.tiri[nota.tipo] ?? []).flatMap((t) => {
    const f = rendiCompleto(t.formula, dati);
    const r = t.riesce ? rendiCompleto(t.riesce, dati) : "";
    // Un valore che non è un dado («tagliente») non diventa un bottone che non funziona.
    // Nello statblock di Atlas i dadi si tirano già; qui restano solo i tiri che riescono o falliscono.
    if (daAtlas && !m.statblockRicavato && !r && !t.gradi) return [];
    return f && r !== null && tira(f)
      ? [{ nome: t.nome, f, r, gradi: t.gradi, prova: t.gradi || !!r || f.startsWith(m.dado) }]
      : [];
  });
  const pulsanti = tiri.length > 0 && (
    <div class="gdr-riga">
      {tiri.map((t) => (
        <button
          key={t.nome}
          onClick={() => {
            // L'aiuto vale per le prove, non per il danno; e solo per il prossimo tiro.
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
  if (nostro)
    return (
      <div class="gdr-gioco">
        <div class="gdr-testa">
          <b>{m.nome}</b>
          {daCatalogo}
        </div>
        {sua}
        {provenienza}
        <Statblock key={path} p={p} nota={nota} img={img} />
        {pulsanti}
      </div>
    );
  return (
    <div class="gdr-gioco">
      <div class="gdr-testa">
        <b>{m.nome}</b>
        {daCatalogo}
        {daRaccogliere}
        <button class="gdr-lieve" onClick={cambia}>
          {apri ? "Fatto" : "Modifica"}
        </button>
      </div>
      {!apri && sua}
      {provenienza}
      {apri ? (
        // I valori che stanno insieme (le sei caratteristiche) restano insieme, in una riga loro.
        [true, false].map((insieme) => (
          <dl key={String(insieme)} class={`gdr-campi ${insieme ? "gdr-insieme" : "gdr-fitti"}`}>
            {campi
              .filter((c) => scrivibile(c) && !!c.gruppo === insieme)
              .map((c) => (
                <div key={c.chiave}>
                  <dt>{c.etichetta}</dt>
                  <dd>
                    {c.tipo === "voci" ? (
                      <VociNota campo={c} valore={mano[c.chiave]} scrivi={(v) => scrivi(c.chiave, v)} />
                    ) : (
                      // Si scrive sopra quello che arriva dal mondo: vuoto, si vede che cosa arriva.
                      <CampoNota
                        p={p}
                        campo={{ ...c, aiuto: leggibile(c, dati[c.chiave]) || c.aiuto }}
                        valore={mano[c.chiave]}
                        scrivi={(v) => scrivi(c.chiave, v)}
                      />
                    )}
                  </dd>
                </div>
              ))}
          </dl>
        ))
      ) : daAtlas ? (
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
      {!apri && pulsanti}
    </div>
  );
}

/** Che cosa di questa scheda viene dal mondo o dal catalogo, e da chi. */
function DaDove({ p, nota, m }: { p: Nucleo; nota: Nota; m: Modulo }) {
  const { visti, mano } = p.agganci.di(nota);
  const da = new Map<Origine, string[]>();
  for (const c of m.campi[nota.tipo] ?? [])
    for (const x of visti.get(c.chiave) ?? []) {
      const suoi = da.get(x.da) ?? [];
      // Le sigle restano sigle: «CA», non «ca».
      const nome = /^\p{Lu}{2}/u.test(c.etichetta) ? c.etichetta : c.etichetta.toLowerCase();
      if (!suoi.includes(nome)) suoi.push(nome);
      da.set(x.da, suoi);
    }
  const note = [...da].filter((x): x is [Nota, string[]] => "file" in x[0]);
  if (!da.size) return null;
  return (
    <div class="gdr-da-dove">
      {note.map(([n, che]) => (
        <span key={n.file.path}>
          <Icona nome="corner-down-right" /> Da <LinkNota p={p} nota={n} da={nota.file.path} />: {che.join(", ")}
        </span>
      ))}
      {Object.keys(mano).length > 0 && (
        <button
          class="gdr-lieve gdr-piccolo"
          title="Restano solo i valori derivati dal mondo e dal catalogo"
          onClick={() =>
            new Conferma(
              p.app,
              `Rimuovere i valori scritti a mano di «${nota.nome}»?`,
              [
                `${(m.campi[nota.tipo] ?? [])
                  .filter((c) => c.chiave in mano)
                  .map((c) => c.etichetta)
                  .join(", ")}. Restano i valori derivati dal mondo e dal catalogo.`,
              ],
              "Rimuovi",
              () => void p.agganci.soloDalMondo(nota),
            ).open()
          }
        >
          Rimuovi i valori scritti a mano
        </button>
      )}
    </div>
  );
}

/** Un elenco di voci con nome e testo: i tratti di un popolo. Senza nome né testo, una voce si toglie. */
function VociNota({ campo, valore, scrivi }: { campo: Campo; valore: unknown; scrivi: (v: unknown) => unknown }) {
  const voci = pezzi(campo, valore).map((x) => ({ nome: testo(oggetto(x).nome), testo: testo(oggetto(x).testo) }));
  const metti = (i: number, k: "nome" | "testo", t: string) => {
    const nuove = [...voci];
    nuove[i] = { ...(nuove[i] ?? { nome: "", testo: "" }), [k]: t.trim() };
    const piene = nuove.filter((x) => x.nome || x.testo);
    scrivi(piene.length ? piene : null);
  };
  return (
    <div class="gdr-voci-nota">
      {[...voci, { nome: "", testo: "" }].map((x, i) => (
        <div key={i}>
          <input
            type="text"
            aria-label={`${campo.etichetta}, ${i + 1}: nome`}
            placeholder={i < voci.length ? "Nome" : "Aggiungi un nome"}
            defaultValue={x.nome}
            onChange={(e) => metti(i, "nome", e.currentTarget.value)}
          />
          {i < voci.length && (
            <textarea
              rows={2}
              aria-label={`${x.nome}: che cosa fa`}
              placeholder="Effetto"
              defaultValue={x.testo}
              onChange={(e) => metti(i, "testo", e.currentTarget.value)}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/** Lo statblock di Atlas dentro la scheda: si legge, si tira e si modifica qui. I valori restano le proprietà della nota. */
function Statblock({ p, nota, img }: { p: Nucleo; nota: Nota; img: TFile | null }) {
  const r = useRef<HTMLDivElement>(null);
  const disegno = useRef<StatblockAtlas | null>(null);
  // Quello che lo statblock mostra adesso: con questo si confronta ogni modifica.
  const mostrati = useRef<Dati>({});
  const cosa = () => {
    const values = (mostrati.current = JSON.parse(JSON.stringify(nota.fm)) as Dati);
    return {
      templateId: testo(nota.fm["atlas-template"]),
      values,
      art: { src: img && p.app.vault.getResourcePath(img), onChoose: () => p.note.scegliImmagine(nota.file) },
      onChange: (nuovi: Dati) => {
        const prima = mostrati.current;
        mostrati.current = nuovi;
        void p.note.cambiaFm(nota.file, (fm) => {
          // Solo quello che è cambiato qui: il resto può averlo toccato qualcun altro nel frattempo.
          for (const k of new Set([...Object.keys(prima), ...Object.keys(nuovi)])) {
            if (JSON.stringify(prima[k]) === JSON.stringify(nuovi[k])) continue;
            if (k in nuovi) fm[k] = nuovi[k];
            else delete fm[k];
          }
        });
      },
    };
  };
  useEffect(() => {
    disegno.current = r.current && p.atlas.disegnaStatblock(r.current, cosa());
    return () => disegno.current?.destroy();
  }, []);
  const scritto = JSON.stringify(nota.fm) + (img?.path ?? "");
  useEffect(() => disegno.current?.update(cosa()), [scritto]);
  return <div ref={r} class="gdr-statblock" />;
}
