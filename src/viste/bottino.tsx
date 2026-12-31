/** @file Assegnazione del bottino ai personaggi. */
import type { TFile } from "obsidian";
import { aTesta, leggiPresa, perVolta, pezziDiBottino, scriviPresa } from "../cuore/bottino";
import { piano } from "../cuore/catalogo";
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
  /** Solo gli oggetti che nessuno ha ancora preso. */
  resta?: boolean;
  /** Un oggetto che era addosso a qualcuno, e non era scritto. */
  preso?: (file: TFile) => Promise<unknown>;
};
/** Quanti pezzi di un bottino nessuno ha ancora preso; le monete hanno la loro cassa. */
export function daAssegnare(p: Nucleo, da: Nota, scritto: string): number {
  if (!p.config.tipo("oggetto") || !p.indice.gruppo().length) return 0;
  const presi = lista(da.fm.spartito).flatMap((v) => leggiPresa(v) ?? []),
    quanti = (nome: string) => presi.filter((x) => piano(x.che) === piano(nome)).reduce((n, x) => n + x.quanti, 0);
  return pezziDiBottino(scritto)
    .filter((x) => !x.monete)
    .reduce((n, x) => n + Math.max(0, x.quanti - quanti(x.nome)), 0);
}
/** Un pezzo per riga, e un clic per dire chi lo prende: la nota dell'oggetto nasce lì, se non c'è. */
export function Spartisci({ p, da, scritto, motivo, dove, nemici = [], preso, resta }: Che) {
  const gruppo = p.indice.gruppo();
  if (!p.config.tipo("oggetto") || !gruppo.length) return null;
  const scritti = pezziDiBottino(scritto);
  const addosso = nemici.flatMap((n) =>
    p.indice.legami(n).flatMap((l) => (l.relazione.id === "possiede" && !l.inversa && l.altra ? [l.altra] : [])),
  );
  const righe = [
    ...addosso.map((o) => ({ nome: o.nome, quanti: 1, o, voce: null, monete: undefined })),
    ...scritti
      .filter((x) => !addosso.some((o) => piano(o.nome) === piano(x.nome)))
      .map((x) => ({ ...x, ...(x.monete ? { o: null, voce: null } : p.contenuti.oggetto(x.nome, x.quanti)) })),
  ];
  type Riga = (typeof righe)[number];
  const parti = lista(da.fm.spartito).flatMap((v) => leggiPresa(v) ?? []);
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
          const x = leggiPresa(v);
          return !(x && piano(x.che) === piano(detta(nome)) && p.note.risolvi(x.chi, da.file.path) === g.file);
        });
      if (suoi > 0) altri.push(scriviPresa({ chi: p.note.link(g.file, da.file.path), quanti: suoi, che: detta(nome) }));
      if (altri.length) fm.spartito = altri;
      else delete fm.spartito;
    });
    await p.legami.possiede(g, file, n);
  };
  const prende = ({ nome, quanti, o, voce }: Riga, g: Nota) =>
    void p.annulla.insieme(async () => {
      const file = await p.contenuti.notaOggetto({ nome, o, voce });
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
        if (resta && (monete || restano < 1)) return null;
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
                  title="Aggiunge le monete alla cassa del gruppo, nella Home"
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
              <span class="gdr-chi-prende">
                {gruppo.map((g) => (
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
                ))}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}

/** A fine scontro: che cosa resta sul campo, e chi lo prende. */
export function Bottino({ p, scontro, nemici, resta }: { p: Nucleo; scontro: Nota; nemici: Nota[]; resta?: boolean }) {
  if (!p.indice.gruppo().length) return null;
  const aggiungi = (t: string) =>
    p.note.cambiaFm(scontro.file, (fm) => {
      fm.bottino = [testo(fm.bottino).replace(/[,.;\s]+$/, ""), t].filter(Boolean).join(", ");
    });
  const pezzi = (
    <Spartisci
      resta={resta}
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
  );
  if (resta) return pezzi;
  return (
    <div class="gdr-bottino">
      <h4>Bottino</h4>
      {pezzi}
      <Aggiungi
        p={p}
        id={scontro.file.path + "bottino"}
        etichetta="Ricompense: es. 200 mo, una spada d'argento"
        fatto={(t) => void p.annulla.insieme(() => aggiungi(t))}
      />
    </div>
  );
}
