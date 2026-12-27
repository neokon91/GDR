import { conSegno, modificatore } from "../cuore/giocante";
import { dallaSottoclasse, lancia, livelloDi, slotScritti, sottoclassi, type Lancia } from "../cuore/progressione";
import { piano, type Voce } from "../cuore/catalogo";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { FinestraLancia } from "../finestre/lancia";
import { FinestraIncantesimi } from "../finestre/incantesimi";
import { Icona } from "./comuni";

export type Suoi = { nome: string; livello: number | null; voce: Voce | null; sempre: boolean };
/** Quello che un personaggio lancia: con che cosa, quanti slot restano, quali incantesimi ha pronti. */
export function magiaDi(
  p: Nucleo,
  d: Dati,
): { l: Lancia | null; slot: [number, number, number][]; suoi: Suoi[] } | null {
  const voci = p.contenuti.voci(),
    r = p.config.modulo?.regole,
    l = r ? lancia(r, voci, testo(d.classe), numero(d.livello) ?? 1) : null,
    // Gli slot scritti nella nota vincono: chi ha due classi li corregge a mano.
    scritti = oggetto(d.slot),
    totali = Object.keys(scritti).length ? scritti : slotScritti(l),
    usati = oggetto(d.slot_usati);
  const slot = Object.entries(totali)
    .flatMap(([k, n]): [number, number, number][] => {
      const q = numero(n) ?? 0;
      return q > 0 ? [[Number(k), q, Math.min(q, numero(usati[k]) ?? 0)]] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  const nomi = lista(d.preparati).map(testo).filter(Boolean);
  if (!l && !slot.length && !nomi.length) return null;
  const sotto = sottoclassi(voci, testo(d.classe)).find((v) => piano(v.nome) === piano(testo(d.sottoclasse))) ?? null,
    sempre = new Set(dallaSottoclasse(sotto, numero(d.livello) ?? 1).map(piano)),
    incantesimi = new Map(voci.filter((v) => v.genere === "Incantesimi").map((v) => [piano(v.nome), v]));
  const suoi = nomi.map((nome) => {
    const voce = incantesimi.get(piano(nome)) ?? null;
    return { nome, voce, livello: voce && livelloDi(voce), sempre: sempre.has(piano(nome)) };
  });
  return { l, slot, suoi };
}
/** La CD e il bonus per colpire dei suoi incantesimi. */
export function cdDi(d: Dati, l: Lancia | null): { cd: number; colpire: number } | null {
  const m = l && modificatore(d[l.caratteristica]),
    bc = numero(d.bc) ?? 2 + Math.floor(((numero(d.livello) ?? 1) - 1) / 4);
  return typeof m === "number" ? { cd: 8 + bc + m, colpire: bc + m } : null;
}
export const comeSiDice = (l: number | null): string =>
  l === null ? "Altri" : l === 0 ? "Trucchetti" : `${l}º livello`;

type Props = { p: Nucleo; nota: Nota; dati: Dati; scrivi: (chiave: string, v: unknown) => void };
export function Magia({ p, nota, dati, scrivi }: Props) {
  const m = magiaDi(p, dati);
  if (!m) return null;
  const cd = cdDi(dati, m.l),
    usati = oggetto(dati.slot_usati),
    gradi = [...new Set(m.suoi.map((x) => x.livello))].sort((a, b) => (a ?? 99) - (b ?? 99));
  const usa = (k: number, n: number) => {
    const nuovi = Object.fromEntries(Object.entries({ ...usati, [k]: n }).filter(([, x]) => numero(x)));
    scrivi("slot_usati", Object.keys(nuovi).length ? nuovi : null);
  };
  return (
    <section class="gdr-magia">
      <div class="gdr-testa">
        <h3>Incantesimi</h3>
        {cd && (
          <span class="gdr-piano">
            CD {cd.cd}, per colpire {conSegno(cd.colpire)}
          </span>
        )}
        <button class="gdr-lieve gdr-piccolo" onClick={() => new FinestraIncantesimi(p, nota).open()}>
          <Icona nome="list-checks" /> {m.suoi.length ? "Cambia incantesimi" : "Scegli incantesimi"}
        </button>
      </div>
      {m.slot.length > 0 && (
        <div class="gdr-slot">
          {m.slot.map(([k, n, spesi]) => (
            <span key={k} role="group" aria-label={`Slot di ${k}º livello: ${n - spesi} su ${n}`}>
              <small>{k}º</small>
              {Array.from({ length: n }, (_, i) => {
                const libero = i < n - spesi;
                return (
                  <button
                    key={i}
                    class={libero ? "gdr-libero" : ""}
                    aria-label={libero ? `Usa uno slot di ${k}º livello` : `Recupera uno slot di ${k}º livello`}
                    onClick={() => usa(k, libero ? spesi + 1 : spesi - 1)}
                  />
                );
              })}
            </span>
          ))}
        </div>
      )}
      {gradi.map((g) => (
        <p key={String(g)} class="gdr-incantesimi">
          <small>{comeSiDice(g)}</small>
          {m.suoi
            .filter((x) => x.livello === g)
            .map((x) =>
              x.voce ? (
                <button key={x.nome} class="gdr-piccolo" onClick={() => new FinestraLancia(p, nota, x.voce!).open()}>
                  {x.nome}
                </button>
              ) : (
                <span key={x.nome}>{x.nome}</span>
              ),
            )}
        </p>
      ))}
    </section>
  );
}
