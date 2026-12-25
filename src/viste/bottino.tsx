import { aTesta, pezziDiBottino } from "../cuore/bottino";
import { piano } from "../cuore/catalogo";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Aggiungi, LinkNota } from "./comuni";

/** Che cosa resta sul campo, e chi lo prende: un clic fa la nota dell'oggetto, se non c'è, e gliela mette in mano. */
export function Bottino({ p, scontro, nemici }: { p: Nucleo; scontro: Nota; nemici: Nota[] }) {
  const gruppo = p.indice.gruppo(),
    possiede = p.config.modello.relazioni.find((r) => r.id === "possiede");
  if (!possiede || !p.config.tipo("oggetto")) return null;
  const diChi = (o: Nota) =>
    p.indice.legami(o).filter((l) => l.relazione.id === "possiede" && l.inversa && !l.finito && l.altra);
  // Quello che avevano addosso resta in elenco anche dopo che è passato di mano: era scritto nel loro bottino o da loro.
  const scritti = pezziDiBottino(
    [scontro, ...nemici]
      .map((n) => testo(n.fm.bottino))
      .filter(Boolean)
      .join("\n"),
  );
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
      // Era addosso a un nemico: resta scritto qui che viene da questo scontro.
      if (addosso.some((x) => x.file === file) && !scritti.some((x) => piano(x.nome) === piano(nome)))
        await aggiungi(p.note.link(file, scontro.file.path));
    });
  const aggiungi = (t: string) =>
    p.note.cambiaFm(scontro.file, (fm) => {
      fm.bottino = [testo(fm.bottino).replace(/[,.;\s]+$/, ""), t].filter(Boolean).join(", ");
    });
  return (
    <div class="gdr-bottino">
      <h4>Bottino</h4>
      {righe.map(({ nome, o, monete }) => (
        <div key={nome} class="gdr-riga">
          {o ? <LinkNota p={p} nota={o} da={scontro.file.path} /> : <span>{nome}</span>}
          {monete ? (
            <small>{aTesta(monete[0], gruppo.length)}</small>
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
      ))}
      <Aggiungi
        p={p}
        id={scontro.file.path + "bottino"}
        etichetta="Che cosa trovano: es. 200 mo, una spada d'argento"
        fatto={(t) => void p.annulla.insieme(() => aggiungi(t))}
      />
    </div>
  );
}
