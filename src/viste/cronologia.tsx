/** @file Cronologia degli eventi datati. */
import { useState } from "preact/hooks";
import { cronologia } from "../cuore/tempo";
import type Nucleo from "../main";
import type { NotaDatata } from "../servizi/tempo";
import { Icona, LinkNota, Sezione } from "./comuni";
import { InData } from "./in-data";
import { Linea } from "./linea";

/** Con poche date basta un elenco; con molte si divide per anni, o per secoli. */
const FILA = 25;
/** Tutto quello che ha una data, in fila, con «oggi» al suo posto. */
export function Cronologia({ p }: { p: Nucleo }) {
  const [tipo, setTipo] = useState(""),
    [modo, setModo] = useState<"" | "linea" | "data">(""),
    accadute = p.indice.nelTempo(),
    vite = p.tempo.vite(),
    // Con tante persone le nascite coprirebbero la storia: allora si chiedono.
    [conVite, setConVite] = useState(accadute.length + vite.length <= FILA * 2);
  const note: NotaDatata[] = conVite ? [...accadute, ...vite] : accadute;
  const tipi = [...new Set(note.map((n) => n.tipo))].flatMap((id) => p.config.tipo(id) ?? []);
  const { datate, senza } = cronologia(p.config.calendario, tipo ? note.filter((n) => n.tipo === tipo) : note);
  const oggi = p.tempo.oggi();
  const anno = (g: number) => Math.floor(g / p.config.calendario.anno),
    primo = datate[0] ? anno(datate[0].data.giorno) : 0,
    ultimo = datate.at(-1) ? anno(datate.at(-1)!.data.giorno) : 0,
    ogni = ultimo - primo > 300 ? 100 : ultimo - primo > 30 ? 10 : 1;
  const periodo = (g: number) => Math.floor(anno(g) / ogni) * ogni;
  const nomePeriodo = (x: number) => (ogni === 1 ? `Anno ${x}` : `Dal ${x} al ${x + ogni - 1}`);
  const divisa = datate.length > FILA && ultimo > primo;
  const periodi = new Map<number, typeof datate>();
  for (const x of datate) {
    const k = divisa ? periodo(x.data.giorno) : 0;
    periodi.set(k, [...(periodi.get(k) ?? []), x]);
  }
  const adessoIn = oggi === null ? null : divisa ? periodo(oggi) : 0;
  if (adessoIn !== null && !periodi.has(adessoIn)) periodi.set(adessoIn, []);
  if (!note.length && !vite.length)
    return (
      <p class="gdr-piano">
        Nessuna data. Compilare la data di un evento, la nascita di un personaggio o la fondazione di un luogo, per
        esempio 12 marzo 1021.
      </p>
    );
  const riga = (n: NotaDatata, quando: string) => (
    <li key={n.file.path + (n.cosa ?? "")}>
      <span class="gdr-quando">{quando}</span>
      <LinkNota p={p} nota={n} />
      {n.cosa && <small>{n.cosa}</small>}
      {p.tempo.quanto(n.data) && <small>{p.tempo.quanto(n.data)}</small>}
    </li>
  );
  const adesso = oggi !== null && (
    <li key="oggi" class="gdr-adesso">
      <span class="gdr-quando">{p.dati.oggi}</span>
      <b>Oggi</b>
    </li>
  );
  return (
    <>
      {datate.length > 1 && (
        <div class="gdr-riga" role="group" aria-label="Visualizzazione">
          <button class="gdr-piccolo" aria-pressed={!modo} onClick={() => setModo("")}>
            <Icona nome="list" /> Elenco
          </button>
          <button class="gdr-piccolo" aria-pressed={modo === "linea"} onClick={() => setModo("linea")}>
            <Icona nome="chart-gantt" /> Linea del tempo
          </button>
          <button class="gdr-piccolo" aria-pressed={modo === "data"} onClick={() => setModo("data")}>
            <Icona nome="calendar-search" /> In una data
          </button>
        </div>
      )}
      {modo !== "data" && vite.length > 0 && (
        <label class="gdr-spunta">
          <input
            type="checkbox"
            checked={conVite}
            onChange={(e) => {
              setConVite(e.currentTarget.checked);
              setTipo("");
            }}
          />{" "}
          Nascite, morti e fondazioni
        </label>
      )}
      {modo !== "data" && tipi.length > 1 && (
        <div class="gdr-riga">
          <span class="gdr-piano">Mostra solo</span>
          {tipi.map((t) => (
            <button
              key={t.id}
              class={tipo === t.id ? "gdr-piccolo" : "gdr-lieve"}
              aria-pressed={tipo === t.id}
              onClick={() => setTipo(tipo === t.id ? "" : t.id)}
            >
              {t.cartella.split("/").pop()}
            </button>
          ))}
        </div>
      )}
      {modo === "linea" && <Linea p={p} datate={datate} />}
      {modo === "data" && <InData p={p} datate={cronologia(p.config.calendario, [...accadute, ...vite]).datate} />}
      {[...(modo ? [] : periodi)]
        .sort((a, b) => a[0] - b[0])
        .map(([k, voci]) => {
          const prima = voci.filter((x) => oggi === null || x.data.giorno <= oggi),
            dopo = oggi === null ? [] : voci.filter((x) => x.data.giorno > oggi);
          const elenco = (
            <ol class="gdr-cronologia">
              {prima.map((x) => riga(x.nota, x.nota.data))}
              {k === adessoIn && adesso}
              {dopo.map((x) => riga(x.nota, x.nota.data))}
            </ol>
          );
          // Aperto è il periodo di oggi: il passato lontano resta a un tocco.
          return divisa ? (
            <details key={k} class="gdr-periodo" open={k === adessoIn || (adessoIn === null && k === primo)}>
              <summary>
                {nomePeriodo(k)} <small>{voci.length}</small>
              </summary>
              {elenco}
            </details>
          ) : (
            <div key={k}>{elenco}</div>
          );
        })}
      {modo !== "data" && senza.length > 0 && (
        <Sezione titolo="Senza una data">
          <ul class="gdr-cronologia">{senza.map((n) => riga(n, n.data))}</ul>
        </Sezione>
      )}
    </>
  );
}
