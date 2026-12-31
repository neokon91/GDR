/** @file Ordine dei turni in assenza di Atlas. */
import { tira } from "../cuore/dadi";
import { rendiCompleto } from "../cuore/modelli";
import { giraTurno, leggiTurni, type Combattente, type Turni as Giro } from "../cuore/scontro";
import { numero, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona, LinkNota, PuntiFerita } from "./comuni";

/** L'ordine dei turni dove Atlas non c'è: sul telefono. Con Atlas i turni sono i suoi, sulla mappa. */
export function Turni({ p, path, cc, dati }: { p: Nucleo; path: string; cc: Combattente[]; dati: Dati }) {
  const gruppo = p.indice.gruppo(),
    pg = new Map(gruppo.map((n) => [n.nome, n])),
    presenti = [...cc.map((c) => c.nome), ...pg.keys()],
    t = leggiTurni(dati, presenti);
  // Uno scontro concluso non ha più turni.
  if (p.atlas.api || !cc.length || testo(p.indice.nota(path)?.fm.esito)) return null;

  const numeri = (nome: string): { tipo: string; valori: Dati } => {
    const n = pg.get(nome),
      c = cc.find((x) => x.nome === nome),
      sua = n ?? (c?.nota ? p.indice.nota(p.note.risolvi(c.nota, path)?.path ?? "") : null);
    if (sua) return { tipo: sua.tipo, valori: p.qui.numeri(sua) };
    return { tipo: "creatura", valori: (c?.voce && p.contenuti.voce(c.voce)?.gioco) || {} };
  };
  const lancia = (nome: string): number | undefined => {
    const { tipo, valori } = numeri(nome),
      prova = p.config.modulo?.tiri[tipo]?.find((x) => x.nome === "Iniziativa");
    const formula = prova && rendiCompleto(prova.formula, valori);
    return formula ? tira(formula)?.totale : undefined;
  };
  const scrivi = (x: Giro | null) =>
    p.note.cambiaBlocco(path, "scontro", (d) => {
      if (x) d.set("turni", d.createNode(x));
      else d.delete("turni");
    });
  const conTiro = (nome: string, tiro: number | undefined) =>
    t && scrivi({ ...t, ordine: t.ordine.map((x) => (x.nome === nome ? { nome, tiro } : x)) });
  if (!t)
    return (
      <button
        class="gdr-inizio"
        onClick={() => {
          const primo: Giro = {
            round: 1,
            ora: "",
            ordine: presenti.map((nome) => ({ nome, tiro: pg.has(nome) ? undefined : lancia(nome) })),
          };
          void scrivi(primo);
        }}
      >
        <Icona nome="list-ordered" /> Avvia i turni
      </button>
    );
  // Un gruppo di nemici è fuori quando sono tutti a zero. Un personaggio a zero ha ancora il suo turno.
  const fuori = (nome: string) => {
    const c = cc.find((x) => x.nome === nome);
    return !!c && !pg.has(nome) && c.pf.length >= Number(c.quanti) && c.pf.every((x) => x === 0);
  };
  const manca = t.ordine.some((x) => x.tiro === undefined);
  return (
    <section class="gdr-turni">
      <h2 class="gdr-titolo">Round {t.round}</h2>
      <ol>
        {t.ordine.map(({ nome, tiro }) => (
          <li key={nome} aria-current={nome === t.ora} class={fuori(nome) ? "gdr-caduto" : ""}>
            <input
              key={tiro}
              type="number"
              inputMode="numeric"
              aria-label={`Iniziativa di ${nome}`}
              placeholder="—"
              defaultValue={tiro === undefined ? "" : String(tiro)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={(e) => {
                const n = numero(e.currentTarget.value);
                if (n !== tiro) void conTiro(nome, n);
              }}
            />
            {pg.has(nome) ? <LinkNota p={p} nota={pg.get(nome)!} /> : <span>{nome}</span>}
            {pg.has(nome) && <PfDi p={p} nota={pg.get(nome)!} />}
            {tiro === undefined && lancia(nome) !== undefined && (
              <button
                class="gdr-x clickable-icon"
                aria-label={`Tira l'iniziativa di ${nome}`}
                onClick={() => void conTiro(nome, lancia(nome))}
              >
                <Icona nome="dices" />
              </button>
            )}
          </li>
        ))}
      </ol>
      {manca && <p class="gdr-piano">Inserire i tiri dei giocatori. Chi non ne ha uno agisce per ultimo.</p>}
      <div class="gdr-riga">
        <button class="mod-cta" onClick={() => void scrivi(giraTurno(t, 1, fuori))}>
          {t.ora ? "Turno successivo" : "Primo turno"}
        </button>
        {t.ora && (
          <button
            class="clickable-icon"
            aria-label="Turno precedente"
            onClick={() => void scrivi(giraTurno(t, -1, fuori))}
          >
            <Icona nome="undo-2" />
          </button>
        )}
        <button class="gdr-lieve gdr-piccolo" onClick={() => void scrivi(null)}>
          Termina i turni
        </button>
      </div>
    </section>
  );
}

function PfDi({ p, nota }: { p: Nucleo; nota: Nota }) {
  const g = p.qui.numeri(nota),
    max = numero(g.pf_max),
    ora = numero(g.pf) ?? max;
  if (ora === undefined) return null;
  return <PuntiFerita nome={nota.nome} adesso={ora} max={max} scrivi={(n) => void p.agganci.aMano(nota, "pf", n)} />;
}
