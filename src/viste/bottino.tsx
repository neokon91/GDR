import type { TFile } from "obsidian";
import { aTesta, pezziDiBottino } from "../cuore/bottino";
import { piano } from "../cuore/catalogo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Aggiungi, LinkNota } from "./comuni";

type Che = {
  p: Nucleo;
  /** La nota da cui viene: uno scontro, un luogo, una missione. */
  da: Nota;
  /** Scritto come si parla. */
  scritto: string;
  /** Come si chiama nella cassa del gruppo. */
  motivo: string;
  /** Chi lo aveva: gli oggetti suoi passano di mano. */
  nemici?: Nota[];
  /** Un oggetto che era addosso a qualcuno, e non era scritto. */
  preso?: (file: TFile) => Promise<unknown>;
};
/** Un pezzo per riga, e un clic per dire chi lo prende: la nota dell'oggetto nasce lì, se non c'è. */
export function Spartisci({ p, da, scritto, motivo, nemici = [], preso }: Che) {
  const gruppo = p.indice.gruppo(),
    possiede = p.config.modello.relazioni.find((r) => r.id === "possiede");
  if (!possiede || !p.config.tipo("oggetto") || !gruppo.length) return null;
  const diChi = (o: Nota) =>
    p.indice.legami(o).filter((l) => l.relazione.id === "possiede" && l.inversa && !l.finito && l.altra);
  const scritti = pezziDiBottino(scritto);
  const addosso = nemici.flatMap((n) =>
    p.indice.legami(n).flatMap((l) => (l.relazione.id === "possiede" && !l.inversa && l.altra ? [l.altra] : [])),
  );
  const nota = (nome: string) => p.indice.diTipo("oggetto").find((n) => piano(n.nome) === piano(nome)) ?? null;
  const righe = [
    ...addosso.map((o) => ({ nome: o.nome, o, monete: undefined })),
    ...scritti
      .filter((x) => !addosso.some((o) => piano(o.nome) === piano(x.nome)))
      .map((x) => ({ ...x, o: x.monete ? null : nota(x.nome) })),
  ];
  const prende = (nome: string, o: Nota | null, chi: Nota) =>
    void p.annulla.insieme(async () => {
      const voce = o ? null : p.contenuti.voci().find((v) => v.tipo === "oggetto" && piano(v.nome) === piano(nome));
      const file = o?.file ?? (voce ? await p.contenuti.crea(voce) : await p.note.crea("oggetto", nome));
      if (!file) return;
      const suoi = o ? diChi(o) : [];
      for (const l of suoi)
        if (l.altra!.file === chi.file || gruppo.includes(l.altra!) || nemici.includes(l.altra!))
          await p.legami.scollega(l);
      if (suoi.some((l) => l.altra!.file === chi.file)) return;
      await p.legami.lega(
        chi,
        { file, nome: file.basename, tipo: "oggetto", fm: {} },
        { relazione: possiede, inversa: false },
      );
      if (addosso.some((x) => x.file === file) && !scritti.some((x) => piano(x.nome) === piano(nome)))
        await preso?.(file);
    });
  return (
    <>
      {righe.map(({ nome, o, monete }) => {
        const riga = monete && p.cassa.da(da, monete);
        return (
          <div key={nome} class="gdr-riga">
            {o ? <LinkNota p={p} nota={o} da={da.file.path} /> : <span>{nome}</span>}
            {monete ? (
              <>
                <small>{aTesta(monete.quante, gruppo.length)}</small>
                {p.cassa.dove() && (
                  <button
                    class="gdr-piccolo"
                    aria-pressed={!!riga}
                    aria-label={`${nome} in cassa`}
                    title="Le segna nella cassa del gruppo, nella Home"
                    onClick={() =>
                      void p.annulla.insieme(() =>
                        riga ? p.cassa.togli(riga) : p.cassa.segna({ ...monete, per: p.cassa.motivo(motivo, da) }),
                      )
                    }
                  >
                    In cassa
                  </button>
                )}
              </>
            ) : (
              gruppo.map((g) => (
                <button
                  key={g.file.path}
                  class="gdr-piccolo"
                  aria-pressed={!!o && diChi(o).some((l) => l.altra!.file === g.file)}
                  aria-label={`${nome} a ${g.nome}`}
                  onClick={() => prende(nome, o, g)}
                >
                  {g.nome}
                </button>
              ))
            )}
          </div>
        );
      })}
    </>
  );
}

/** A fine scontro: che cosa resta sul campo, e chi lo prende. */
export function Bottino({ p, scontro, nemici }: { p: Nucleo; scontro: Nota; nemici: Nota[] }) {
  if (!p.indice.gruppo().length) return null;
  const aggiungi = (t: string) =>
    p.note.cambiaFm(scontro.file, (fm) => {
      fm.bottino = [testo(fm.bottino).replace(/[,.;\s]+$/, ""), t].filter(Boolean).join(", ");
    });
  return (
    <div class="gdr-bottino">
      <h4>Bottino</h4>
      <Spartisci
        p={p}
        da={scontro}
        scritto={[scontro, ...nemici]
          .map((n) => testo(n.fm.bottino))
          .filter(Boolean)
          .join("\n")}
        motivo="bottino"
        nemici={nemici}
        // Resta scritto qui che viene da questo scontro.
        preso={(file) => aggiungi(p.note.link(file, scontro.file.path))}
      />
      <Aggiungi
        p={p}
        id={scontro.file.path + "bottino"}
        etichetta="Che cosa trovano: es. 200 mo, una spada d'argento"
        fatto={(t) => void p.annulla.insieme(() => aggiungi(t))}
      />
    </div>
  );
}
