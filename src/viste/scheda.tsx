import { Menu } from "obsidian";
import type Nucleo from "../main";
import { destinazione, type Campo } from "../cuore/modello";
import { leggiOrologio } from "../cuore/tempo";
import { pieno, testo } from "../cuore/valori";
import { CampoNota } from "./campo";
import { Icona, useMondo } from "./comuni";
import { Gioco } from "./gioco";
import { Mappa } from "./mappa";
import { SchedaOrologio } from "./orologio";
import { Riparo } from "./riparo";
import { Tavolo } from "./tavolo";
import { Svela } from "./svela";

const VUOTO: Record<Campo["tipo"], unknown> = {
  testo: "",
  numero: null,
  si_no: false,
  scelta: null,
  coppie: {},
  voci: [],
};

/** La scheda di una nota: solo i campi che servono, gli altri dietro «Aggiungi»; sotto, la parte del gioco. */
export function Scheda({ p, path }: { p: Nucleo; path: string }) {
  useMondo(p);
  const nota = p.indice.nota(path),
    tipo = nota && p.config.tipo(nota.tipo);
  if (!nota || !tipo)
    return (
      <p class="gdr-piano">
        Questa nota non ha ancora un tipo: scrivi <code>tipo: luogo</code> nelle proprietà.
      </p>
    );
  const presenti = tipo.campi.filter((c) => Object.hasOwn(nota.fm, c.chiave)),
    assenti = tipo.campi.filter((c) => !Object.hasOwn(nota.fm, c.chiave));
  // Un link vuoto per Obsidian è la nota stessa: senza immagine non si cerca niente.
  const dove = destinazione(nota.fm.immagine) || destinazione(nota.fm.image),
    img = dove ? p.app.metadataCache.getFirstLinkpathDest(dove, path) : null;
  const orologio = tipo.orologio ? leggiOrologio(nota.fm) : null;
  const altri = (e: MouseEvent) => {
    const m = new Menu();
    for (const c of assenti)
      m.addItem((i) =>
        i.setTitle(c.etichetta).onClick(
          () =>
            void p.note.cambiaFm(nota.file, (fm) => {
              fm[c.chiave] = VUOTO[c.tipo];
            }),
        ),
      );
    if (tipo.orologio && !orologio)
      m.addItem((i) =>
        i
          .setTitle("Orologio")
          .setIcon("clock")
          .onClick(() => void p.tempo.passi(nota, 6)),
      );
    if (!img)
      m.addItem((i) =>
        i
          .setTitle("Immagine")
          .setIcon("image")
          .onClick(() => p.note.scegliImmagine(nota.file)),
      );
    if (!nota.fm.mappa)
      m.addItem((i) =>
        i
          .setTitle("Mappa")
          .setIcon("map")
          .onClick(() => p.note.scegliMappa(nota.file)),
      );
    m.showAtMouseEvent(e);
  };
  return (
    <div class="gdr gdr-scheda">
      <div class="gdr-testa">
        <span class="gdr-piano">
          <Icona nome={tipo.icona} /> {tipo.nome}
        </span>
        {tipo.domanda && <em>{tipo.domanda}</em>}
      </div>
      <div class={img ? "gdr-con-immagine" : ""}>
        {img && <img src={p.app.vault.getResourcePath(img)} alt={nota.nome} />}
        <div>
          <dl class="gdr-campi">
            {presenti.map((c) => (
              <div key={c.chiave}>
                <dt>{c.etichetta}</dt>
                <dd>
                  <CampoNota
                    campo={c}
                    valore={nota.fm[c.chiave]}
                    scrivi={(v) =>
                      void p.note.cambiaFm(nota.file, (fm) => {
                        fm[c.chiave] = v;
                      })
                    }
                  />
                  {c.chiave === tipo.data && p.tempo.quanto(testo(nota.fm[c.chiave])) && (
                    <small>{p.tempo.quanto(testo(nota.fm[c.chiave]))}</small>
                  )}
                  {!pieno(nota.fm[c.chiave]) && (
                    <button
                      class="gdr-x clickable-icon"
                      aria-label={`Togli ${c.etichetta}`}
                      onClick={() =>
                        void p.note.cambiaFm(nota.file, (fm) => {
                          delete fm[c.chiave];
                        })
                      }
                    >
                      <Icona nome="x" />
                    </button>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {(assenti.length > 0 || (tipo.orologio && !orologio) || !img || !nota.fm.mappa) && (
            <button class="gdr-lieve" onClick={altri}>
              <Icona nome="plus" /> Aggiungi
            </button>
          )}
        </div>
      </div>
      {orologio && (
        <Riparo>
          <SchedaOrologio p={p} nota={nota} o={orologio} />
        </Riparo>
      )}
      <Riparo>
        <Mappa p={p} path={path} />
      </Riparo>
      <Tavolo p={p} nota={nota} img={img} />
      <Riparo>
        <Gioco p={p} path={path} />
      </Riparo>
      <Svela p={p} path={path} />
    </div>
  );
}
