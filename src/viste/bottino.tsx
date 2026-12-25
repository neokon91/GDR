import type { TFile } from "obsidian";
import { aTesta, leggiParte, perVolta, pezziDiBottino, scriviParte } from "../cuore/bottino";
import { alPlurale, piano } from "../cuore/catalogo";
import { lista, testo } from "../cuore/valori";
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
  /** Se una nota ha più tesori: la stanza. */
  dove?: string;
  /** Chi lo aveva: gli oggetti suoi passano di mano. */
  nemici?: Nota[];
  /** Un oggetto che era addosso a qualcuno, e non era scritto. */
  preso?: (file: TFile) => Promise<unknown>;
};
/** Un pezzo per riga, e un clic per dire chi lo prende: la nota dell'oggetto nasce lì, se non c'è. */
export function Spartisci({ p, da, scritto, motivo, dove, nemici = [], preso }: Che) {
  const gruppo = p.indice.gruppo();
  if (!p.config.tipo("oggetto") || !gruppo.length) return null;
  const scritti = pezziDiBottino(scritto);
  const addosso = nemici.flatMap((n) =>
    p.indice.legami(n).flatMap((l) => (l.relazione.id === "possiede" && !l.inversa && l.altra ? [l.altra] : [])),
  );
  /** Con «2 pozioni» si cerca la pozione. */
  const cerca = <T extends { nome: string }>(tra: T[], nome: string, quanti: number) => {
    const uguale = tra.find((x) => piano(x.nome) === piano(nome));
    // Il catalogo ha anche voci al plurale, che parlano di tutta la famiglia.
    const uno = quanti > 1 ? tra.find((x) => x !== uguale && alPlurale(x.nome, nome)) : undefined;
    return uno ?? uguale ?? null;
  };
  const righe = [
    ...addosso.map((o) => ({ nome: o.nome, quanti: 1, o, voce: null, monete: undefined })),
    ...scritti
      .filter((x) => !addosso.some((o) => piano(o.nome) === piano(x.nome)))
      .map((x) => {
        const o = x.monete ? null : cerca(p.indice.diTipo("oggetto"), x.nome, x.quanti);
        const voce =
          o || x.monete
            ? null
            : cerca(
                p.contenuti.voci().filter((v) => v.tipo === "oggetto"),
                x.nome,
                x.quanti,
              );
        return { ...x, nome: o?.nome ?? voce?.nome ?? x.nome, o, voce };
      }),
  ];
  type Riga = (typeof righe)[number];
  const parti = lista(da.fm.spartito).flatMap((v) => leggiParte(v) ?? []);
  const detta = (nome: string) => (dove ? `${nome} (${dove})` : nome);
  const ha = (nome: string, g: Nota) =>
    parti
      .filter((x) => piano(x.che) === piano(detta(nome)) && p.note.risolvi(x.chi, da.file.path) === g.file)
      .reduce((n, x) => n + x.quanti, 0);
  /** Cambia di `n` quanti ne ha: nella nota da cui vengono resta scritto, nella sua cambia il legame. */
  const passa = async (nome: string, file: TFile, g: Nota, n: number) => {
    await p.note.cambiaFm(da.file, (fm) => {
      const suoi = ha(nome, g) + n,
        altri = lista(fm.spartito).filter((v) => {
          const x = leggiParte(v);
          return !(x && piano(x.che) === piano(detta(nome)) && p.note.risolvi(x.chi, da.file.path) === g.file);
        });
      if (suoi > 0) altri.push(scriviParte({ chi: p.note.link(g.file, da.file.path), quanti: suoi, che: detta(nome) }));
      if (altri.length) fm.spartito = altri;
      else delete fm.spartito;
    });
    await p.legami.possiede(g, file, n);
  };
  const prende = ({ nome, quanti, o, voce }: Riga, g: Nota) =>
    void p.annulla.insieme(async () => {
      const file = o?.file ?? (voce ? await p.contenuti.crea(voce) : await p.note.crea("oggetto", nome));
      if (!file) return;
      const suoi = ha(nome, g),
        presi = gruppo.reduce((n, x) => n + ha(nome, x), 0);
      if (quanti > 1 && presi < quanti)
        return passa(nome, file, g, Math.min(perVolta(quanti, gruppo.length), quanti - presi));
      if (suoi) return passa(nome, file, g, -suoi);
      for (const x of gruppo) if (ha(nome, x)) await passa(nome, file, x, -ha(nome, x));
      for (const n of nemici)
        for (const l of p.indice.legami(n))
          if (l.relazione.id === "possiede" && !l.inversa && l.altra?.file === file) await p.legami.scollega(l);
      await passa(nome, file, g, 1);
      if (addosso.some((x) => x.file === file) && !scritti.some((x) => piano(x.nome) === piano(nome)))
        await preso?.(file);
    });
  return (
    <>
      {righe.map((x) => {
        const { nome, quanti, o, monete } = x,
          riga = monete && p.cassa.da(da, monete),
          restano = quanti - gruppo.reduce((n, g) => n + ha(nome, g), 0);
        return (
          <div key={nome} class="gdr-riga">
            {o ? <LinkNota p={p} nota={o} da={da.file.path} /> : <span>{nome}</span>}
            {quanti > 1 && (
              <small>
                {0 < restano && restano < quanti
                  ? `×${quanti}, ne ${restano === 1 ? "resta" : "restano"} ${restano}`
                  : `×${quanti}`}
              </small>
            )}
            {monete ? (
              <>
                <small>{aTesta(monete.quante, gruppo.length)}</small>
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
              </>
            ) : (
              gruppo.map((g) => (
                <button
                  key={g.file.path}
                  class="gdr-piccolo"
                  aria-pressed={ha(nome, g) > 0}
                  aria-label={`${nome} a ${g.nome}`}
                  disabled={quanti > 1 && restano < 1 && !ha(nome, g)}
                  onClick={() => prende(x, g)}
                >
                  {g.nome}
                  {ha(nome, g) > 1 && ` ×${ha(nome, g)}`}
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
