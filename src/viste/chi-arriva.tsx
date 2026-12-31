/** @file Proposte di scontro adeguate al gruppo e al luogo. */
import { useState } from "preact/hooks";
import { componi, terrenoDi, terreni, vive, type Candidato, type Schieramento } from "../cuore/incontri";
import { sfida, valgono } from "../cuore/sfida";
import { SENZA_REGOLE } from "../cuore/regole";
import { numero, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";

/** Chi potrebbe esserci qui: quattro scontri possibili, giusti per questo gruppo. */
export function ChiArriva({ p, path, luogo }: { p: Nucleo; path: string; luogo: Nota | null }) {
  const regole = p.config.modulo?.regole ?? SENZA_REGOLE,
    noti = terreni(regole),
    nomi = regole.sfida?.nomi ?? [];
  const dove = luogo ?? p.qui.luogo(),
    salita = p.config.modello.relazioni.find((r) => r.id === "si_trova_in");
  const posti = dove && salita ? [dove, ...p.indice.catena(dove, salita)] : [];
  const [aperto, setAperto] = useState(false),
    [terreno, setTerreno] = useState(
      () =>
        terrenoDi(
          regole,
          posti.map((n) => n.fm),
        ) ||
        (noti[0] ?? ""),
    ),
    [grado, setGrado] = useState(Math.min(1, nomi.length - 1)),
    [viste, setViste] = useState<Schieramento[] | null>(null);
  const livelli = p.indice.gruppo().flatMap((n) => numero(p.qui.numeri(n).livello) ?? []);
  if (!noti.length || !nomi.length || !p.contenuti.voci().length) return null;
  if (!aperto)
    return (
      <button class="gdr-lieve gdr-piccolo gdr-inizio" onClick={() => setAperto(true)}>
        <Icona nome="binoculars" /> Suggerisci avversari
      </button>
    );
  if (!livelli.length)
    return <p class="gdr-piano">Per proporre avversari occorre il livello del gruppo, da indicare nella Home.</p>;
  const soglie = sfida(regole, livelli, 0)?.soglie ?? [];
  const cerca = (t = terreno, g = grado) => {
    const max = soglie[g]?.punti ?? 0,
      min = g ? soglie[g - 1]!.punti : max / 2;
    const giro = new Set(posti.map((n) => n.file));
    const suoi: Candidato[] = p.indice.diTipo("creatura").flatMap((n) => {
      const qui = p.qui.verso(n, "si_trova_in").some((x) => giro.has(x.file)),
        pe = valgono(regole, p.qui.numeri(n));
      return qui && pe && !n.altrui && n.fm.stato !== "morta"
        ? [{ nome: n.nome, pe, famiglia: testo(n.fm.genere), suo: true }]
        : [];
    });
    const gia = new Set(suoi.map((x) => x.nome));
    const altri = p.contenuti.voci().flatMap((v): Candidato[] => {
      const pe = v.tipo === "creatura" && !gia.has(v.nome) && vive(regole, t, v.nome) ? valgono(regole, v.gioco) : 0;
      return pe ? [{ nome: v.nome, pe, famiglia: testo(v.campi.genere) }] : [];
    });
    setViste(componi([...suoi, ...altri], min, max, livelli.length));
  };
  const schiera = (x: Schieramento) =>
    void p.annulla.insieme(async () => {
      for (const c of x.chi) await p.scontri.schieraScritto(path, c.quanti > 1 ? `${c.nome} x${c.quanti}` : c.nome);
      setViste(null);
      setAperto(false);
    });
  return (
    <div class="gdr-generato gdr-chi-arriva">
      <div class="gdr-riga">
        <select
          class="dropdown"
          aria-label="Terreno"
          value={terreno}
          onChange={(e) => {
            setTerreno(e.currentTarget.value);
            if (viste) cerca(e.currentTarget.value);
          }}
        >
          {noti.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          class="dropdown"
          aria-label="Difficoltà"
          value={grado}
          onChange={(e) => {
            setGrado(Number(e.currentTarget.value));
            if (viste) cerca(terreno, Number(e.currentTarget.value));
          }}
        >
          {nomi.map((n, i) => (
            <option key={n} value={i}>
              difficoltà {n}
            </option>
          ))}
        </select>
        <button class="gdr-piccolo" onClick={() => cerca()}>
          <Icona nome="dices" /> {viste ? "Altri" : "Proponi"}
        </button>
      </div>
      {viste?.map((x) => (
        <div key={x.chi.map((c) => c.nome).join()} class="gdr-riga gdr-merce">
          <span class="gdr-riga-testo">
            {x.chi.map((c) => (c.quanti > 1 ? `${c.nome} ×${c.quanti}` : c.nome)).join(" e ")}{" "}
            <small>{x.pe.toLocaleString("it-IT")} PE</small>
          </span>
          <button class="gdr-piccolo" onClick={() => schiera(x)}>
            <Icona nome="plus" /> Schiera
          </button>
        </div>
      ))}
      {viste?.length === 0 && (
        <p class="gdr-piano">
          Nessun avversario adatto a questa difficoltà. Provare un altro terreno o un altro grado.
        </p>
      )}
    </div>
  );
}
