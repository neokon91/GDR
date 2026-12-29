// SFOGLIARE: le note di un tipo in un ordine che dice qualcosa, ognuna con la sua frase.
import { useEffect, useRef, useState } from "preact/hooks";
import { piano } from "../cuore/catalogo";
import { leggiData } from "../cuore/calendario";
import { nomeDa, senzaLink, type Tipo } from "../cuore/modello";
import { albero, gruppi, type Ramo } from "../cuore/sfoglia";
import { testo, perNome } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { LinkNota } from "./comuni";
import { assiUsati, MappaProfili } from "./mappa-profili";
import { soprannomi } from "./soprannomi";

/** Le relazioni per cui vale la pena dividere: dicono dove sta una cosa, o a chi appartiene. */
const DIVIDONO = [
  "campagna",
  "avventura",
  "si_trova_in",
  "fa_parte_di",
  "ha_sede_in",
  "accade_in",
  "specie_di",
  "appartiene_a",
];
const TANTE = 40;

type Modo = { id: string; nome: string };
function modi(p: Nucleo, tipo: Tipo, note: Nota[]): Modo[] {
  const { relazioni } = p.config.modello;
  const usata = (id: string) =>
    note.some((n) => p.indice.legami(n).some((l) => l.relazione.id === id && !l.inversa && l.altra));
  return [
    ...DIVIDONO.flatMap((id) => {
      const r = relazioni.find((r) => r.id === id);
      return r?.da.includes(tipo.id) && usata(id) ? [{ id, nome: nomeDa(r, tipo.id, false) }] : [];
    }),
    ...(tipo.data && note.some((n) => testo(n.fm[tipo.data])) ? [{ id: "data", nome: "Data" }] : []),
    ...(tipo.generi.length && note.some((n) => testo(n.fm.genere)) ? [{ id: "genere", nome: "Tipo" }] : []),
    ...(note.some((n) => p.profili.di(n).length) ? [{ id: "profilo", nome: "Profilo" }] : []),
    ...(assiUsati(tipo, note).length > 1 ? [{ id: "assi", nome: "Mappa dei profili" }] : []),
    { id: "nome", nome: "A–Z" },
  ];
}

/** Con le parole cercate dice anche con quale altro nome è stata trovata. */
export function Riga({ p, nota, q = "" }: { p: Nucleo; nota: Nota; q?: string }) {
  const parole = piano(q).split(/\s+/),
    ha = (nome: string) => parole.every((x) => piano(nome).includes(x)),
    altro = q && !ha(nota.nome) && soprannomi(nota).find(ha),
    frase = [altro && `noto anche come ${altro}`, p.indice.frase(nota)].filter(Boolean).join(" · ");
  return (
    <span class="gdr-riga-voce">
      <LinkNota p={p} nota={nota} /> {frase && <small>{senzaLink(frase)}</small>}
    </span>
  );
}

/** Un gruppo di righe. Una capitale può averne centinaia: si mostrano le prime. */
function Voci({ p, note }: { p: Nucleo; note: Nota[] }) {
  const [tutte, setTutte] = useState(false);
  const viste = tutte ? note : note.slice(0, TANTE);
  return (
    <>
      <ul class="gdr-voci">
        {viste.map((n) => (
          <li key={n.file.path}>
            <Riga p={p} nota={n} />
          </li>
        ))}
      </ul>
      {note.length > viste.length && (
        <button class="gdr-lieve" onClick={() => setTutte(true)}>
          Mostra le altre {note.length - viste.length}
        </button>
      )}
    </>
  );
}

export function Sfoglia({ p, tipo }: { p: Nucleo; tipo: Tipo }) {
  const qui = useRef<HTMLDivElement>(null);
  // Su uno schermo piccolo l'elenco nasce sotto il bordo: chi l'ha chiesto deve vederlo.
  useEffect(() => {
    const el = qui.current;
    if (el && el.getBoundingClientRect().top > el.win.innerHeight * 0.6) el.scrollIntoView({ block: "start" });
  }, []);
  const note = p.indice.diTipo(tipo.id).sort(perNome);
  const possibili = modi(p, tipo, note);
  const [scelto, setScelto] = useState("");
  const modo = possibili.find((m) => m.id === scelto) ?? possibili[0]!;
  const verso = (n: Nota) =>
    p.indice
      .legami(n)
      .flatMap((l) => (l.relazione.id === modo.id && !l.inversa && !l.finito && l.altra ? [l.altra] : []));
  const relazione = p.config.modello.relazioni.find((r) => r.id === modo.id);
  const elenco = (x: Nota[]) => <Voci p={p} note={x} />;
  const rami = (x: Ramo<Nota>[]) => (
    <ul class="gdr-voci">
      {x.map((r) => (
        <li key={r.cosa.file.path}>
          <Riga p={p} nota={r.cosa} />
          {r.figli.length > 0 && rami(r.figli)}
        </li>
      ))}
    </ul>
  );
  const vista = () => {
    if (relazione?.a.length === 1 && relazione.a[0] === tipo.id) {
      const padri = new Map(note.map((n) => [n, verso(n)[0] ?? null]));
      return rami(albero(note, (n) => padri.get(n) ?? null));
    }
    if (relazione)
      return gruppi(note, verso, (k) => k.nome).map((g) => (
        <section key={g.chiave?.file.path ?? ""}>
          <h3>{g.chiave ? <LinkNota p={p} nota={g.chiave} /> : "Altrove"}</h3>
          {elenco(g.cose)}
        </section>
      ));
    if (modo.id === "genere")
      return gruppi(
        note,
        (n) => lista1(testo(n.fm.genere)),
        (k) => k,
      ).map((g) => (
        <section key={g.chiave ?? ""}>
          <h3>{g.chiave ?? "Da decidere"}</h3>
          {elenco(g.cose)}
        </section>
      ));
    if (modo.id === "profilo")
      return gruppi(
        note,
        (n) => p.profili.di(n).map((e) => e.nome),
        (k) => k,
      ).map((g) => (
        <section key={g.chiave ?? ""}>
          <h3>{g.chiave ?? "Senza un'etichetta"}</h3>
          {elenco(g.cose)}
        </section>
      ));
    if (modo.id === "assi") return <MappaProfili p={p} tipo={tipo} note={note} />;
    if (modo.id === "data") {
      const giorno = new Map(note.map((n) => [n, leggiData(p.config.calendario, n.fm[tipo.data])?.giorno ?? Infinity]));
      return (
        <ul class="gdr-voci">
          {[...note]
            .sort((a, b) => (giorno.get(a) === giorno.get(b) ? 0 : giorno.get(a)! - giorno.get(b)!))
            .map((n) => (
              <li key={n.file.path}>
                {testo(n.fm[tipo.data]) && <span class="gdr-quando">{testo(n.fm[tipo.data])}</span>}{" "}
                <Riga p={p} nota={n} />
              </li>
            ))}
        </ul>
      );
    }
    return elenco(note);
  };
  return (
    <div class="gdr-sfoglia" ref={qui}>
      <div class="gdr-testa">
        <h2>{tipo.cartella.split("/").pop()}</h2>
        {possibili.length > 1 && (
          <div class="gdr-riga">
            <span class="gdr-piano">Per</span>
            {possibili.map((m) => (
              <button key={m.id} class="gdr-piccolo" aria-pressed={m.id === modo.id} onClick={() => setScelto(m.id)}>
                {m.nome}
              </button>
            ))}
          </div>
        )}
      </div>
      {vista()}
    </div>
  );
}
const lista1 = (t: string): string[] => (t ? [t] : []);
