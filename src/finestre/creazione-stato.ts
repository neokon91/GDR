/** @file Stato e calcoli della procedura guidata di creazione di un personaggio. */
import { Notice } from "obsidian";
import { useMemo, useState } from "preact/hooks";
import { type Voce } from "../cuore/catalogo";
import {
  componi,
  compra,
  daScegliere,
  delBackground,
  distribuisci,
  finali,
  metodi,
  restano,
  tiraPunteggi,
  type Metodo,
  type Scelte,
  type Tirato,
} from "../cuore/creazione";
import { nomeFile } from "../cuore/modello";
import { aumentiFra, completa, eArmatura, eSottoclasse, sommati, type Aumento } from "../cuore/progressione";
import { SUOI } from "../cuore/propri";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { intero, pulito } from "../viste/aumento";

export type Passo = "chi" | "punteggi" | "carattere";
export type Props = { p: Nucleo; nota: Nota | null; chiudi: () => void; altro: () => void };
export type Stato = ReturnType<typeof useCreazione>;

/** I nuovi tratti e abilità si aggiungono a quelli esistenti. */
function conQuello(gia: Dati, nuovi: Dati): Dati {
  const out = { ...nuovi };
  for (const k of ["abilita", "tiri_salvezza"]) if (nuovi[k]) out[k] = { ...oggetto(gia[k]), ...oggetto(nuovi[k]) };
  if (nuovi.tratti) {
    const suoi = lista(nuovi.tratti).map(oggetto),
      nomi = new Set(suoi.map((x) => testo(x.nome)));
    out.tratti = [...lista(gia.tratti).filter((x) => !nomi.has(testo(oggetto(x).nome))), ...suoi];
  }
  return out;
}

/** `c` sono le regole di creazione del gioco selezionato; `null` se non previste. */
export function useCreazione({ p, nota, chiudi, altro }: Props) {
  const m = p.config.modulo,
    c = m?.regole.creazione ?? null,
    gia: Dati = nota ? p.qui.numeri(nota) : {},
    voci = useMemo(() => p.contenuti.voci(), []),
    classi = voci.filter((v) => v.genere === "Classi" && !eSottoclasse(v)),
    specie = voci.filter((v) => v.genere === "Origini" && v.riga.startsWith("specie")),
    background = voci.filter((v) => v.genere === "Origini" && v.riga === "background"),
    trova = (vv: Voce[], nome: string) => vv.find((v) => v.nome.toLowerCase() === nome.trim().toLowerCase()) ?? null;
  const conClasse = !!m && Object.keys(m.regole.giocante.dado_vita).length > 0;

  const [passo, setPasso] = useState<Passo>("chi"),
    [nome, setNome] = useState(nota?.nome ?? ""),
    [giocatore, setGiocatore] = useState(testo(nota?.fm.giocatore)),
    [classe, setClasse] = useState(testo(gia.classe)),
    [laSpecie, setSpecie] = useState(""),
    [ilBackground, setBackground] = useState(testo(gia.background)),
    [livello, setLivello] = useState(
      String(
        numero(gia.livello) ??
          // Il livello predefinito è quello del gruppo.
          p.indice.gruppo().flatMap((n) => numero(p.qui.numeri(n).livello) ?? [])[0] ??
          1,
      ),
    );
  const possibili = c ? metodi(c) : [];
  const [metodo, setMetodo] = useState<Metodo | null>(null),
    [base, setBase] = useState<Record<string, number>>({}),
    [tirati, setTirati] = useState<Tirato[]>([]),
    [aMano, setAMano] = useState(false),
    [modo, setModo] = useState(0),
    [dove, setDove] = useState<string[]>([]),
    [abilita, setAbilita] = useState<string[]>([]),
    [sottoclasse, setSottoclasse] = useState(testo(gia.sottoclasse)),
    [saliti, setSaliti] = useState<Record<number, Aumento>>({}),
    [armatura, setArmatura] = useState(testo(gia.armatura)),
    [scudo, setScudo] = useState(gia.scudo === true);
  const vClasse = trova(classi, classe),
    vSpecie = trova(specie, laSpecie),
    vBackground = trova(background, ilBackground);
  const genere = nota ? testo(nota.fm.genere) : "giocante",
    campi = p.carattere.campi(genere),
    [tratti, setTratti] = useState<Record<string, string>>(() =>
      Object.fromEntries(campi.map((k) => [k.chiave, testo(nota?.fm[k.chiave])])),
    );
  const [salva, setSalva] = useState(false);
  // --- Punteggi ---
  const scegliMetodo = (k: Metodo) => {
    setMetodo(k);
    setAMano(false);
    if (!c) return;
    if (k === "punti") return setBase(compra(c));
    if (k === "serie") return setBase(distribuisci(c, c.serie, classe, vClasse));
    tiraTutti();
  };
  const tiraTutti = () => {
    if (!c) return;
    const t = tiraPunteggi(c);
    setTirati(t);
    setBase(
      distribuisci(
        c,
        t.map((x) => x.valore),
        classe,
        vClasse,
      ),
    );
  };
  const cambiaClasse = (v: string) => {
    setClasse(v);
    setAbilita([]);
    setSottoclasse("");
    // I punteggi seguono la classe finché non sono modificati manualmente.
    if (c && metodo && metodo !== "punti" && !aMano) setBase(distribuisci(c, Object.values(base), v, trova(classi, v)));
  };
  const resta = c && metodo === "punti" ? restano(c, base) : null,
    troppo = resta !== null && resta < 0;
  const b = c ? delBackground(c, vBackground) : null,
    fra = b?.caratteristiche.length ? b.caratteristiche : (c?.caratteristiche ?? []),
    modoOra = c?.aumenti[modo] ?? [],
    aumenti: Record<string, number> = {};
  const delFondo: Record<string, number> = {};
  // Con un background propone l'aumento delle caratteristiche più alte, modificabile.
  const proposte = (b?.caratteristiche.length ? [...fra] : []).sort((x, y) => (base[y] ?? 0) - (base[x] ?? 0)),
    aChi = (i: number) =>
      dove[i] ??
      proposte.filter((x) => !dove.includes(x))[i - dove.filter((d, j) => j < i && d !== undefined).length] ??
      "";
  modoOra.forEach((quanto, i) => {
    const k = aChi(i);
    if (k && fra.includes(k)) aumenti[k] = delFondo[k] = (aumenti[k] ?? 0) + quanto;
  });
  const quale = Math.max(1, numero(livello) ?? 1),
    daSalire = m && metodo ? aumentiFra(m.regole, vClasse, 0, quale) : [],
    sceltiSalendo = daSalire.map((l) => pulito(saliti[l] ?? { dove: [], talento: "" })),
    conSottoclasse = !!vClasse && quale >= (m?.regole.livelli?.sottoclasse || 99),
    armature = voci.filter(eArmatura);
  for (const [k, n] of Object.entries(sommati(sceltiSalendo))) aumenti[k] = (aumenti[k] ?? 0) + n;
  const finiti = c ? finali(c, { base, aumenti }) : {},
    sceglie = c && vClasse ? daScegliere(c, vClasse) : null,
    sa = b?.abilita ?? [];

  const scelte: Scelte = {
    classe,
    specie: laSpecie,
    background: ilBackground,
    livello: numero(livello) ?? 1,
    base,
    aumenti: metodo ? aumenti : {},
    abilita,
    voci: { classe: vClasse, specie: vSpecie, background: vBackground },
  };
  // Riepilogo delle scelte mancanti, che non impediscono la creazione.
  const somma = (x: number[]) => x.reduce((y, z) => y + z, 0),
    nelCatalogo = (nome: string, v: Voce | null, vv: Voce[]) => (nome.trim() && !v && vv.length ? [nome.trim()] : []),
    sconosciuti = conClasse
      ? [
          ...nelCatalogo(classe, vClasse, classi),
          ...nelCatalogo(laSpecie, vSpecie, specie),
          ...nelCatalogo(ilBackground, vBackground, background),
        ]
      : [],
    mancanti = [
      ...(conSottoclasse && !sottoclasse ? ["la sottoclasse"] : []),
      ...daSalire.filter((l) => !intero(saliti[l])).map((l) => `l'aumento del ${l}º livello`),
      ...(metodo && somma(Object.values(delFondo)) < somma(modoOra) ? ["gli aumenti del background"] : []),
      ...(metodo && sceglie && abilita.length < sceglie.quante
        ? [sceglie.quante - abilita.length === 1 ? "un'abilità" : `${sceglie.quante - abilita.length} abilità`]
        : []),
    ];
  /** `ancora`: prosegue con un nuovo personaggio senza aprire la scheda. */
  const fai = async (ancora = false) => {
    const pulito = nomeFile(nome);
    if (!pulito) return void new Notice("Indicare il nome del personaggio.");
    if (!nota && p.indice.diTipo("personaggio").some((n) => n.nome.toLowerCase() === pulito.toLowerCase()))
      return void new Notice(`«${pulito}» esiste già: aprire la nota e scegliere «Creazione guidata».`);
    setSalva(true);
    try {
      await p.annulla.insieme(async () => {
        const scritti = Object.fromEntries(Object.entries(tratti).filter(([, v]) => v.trim())),
          di: Dati = { ...(giocatore.trim() && { giocatore: giocatore.trim() }), ...scritti };
        const file = nota
          ? nota.file
          : await p.note.crea("personaggio", pulito, {
              genere: "giocante",
              ...p.campagne.allaNascita("personaggio", "giocante"),
              ...di,
            });
        if (!file) return;
        // I tratti del catalogo conservano l'origine, riportata anche nella scheda stampata.
        const da = vSpecie ?? vClasse ?? vBackground;
        if (da?.raccolta.id === SUOI && da.raccolta.attribuzione) di.fonte = da.raccolta.attribuzione;
        else if (da?.raccolta.licenza && !testo(nota?.fm.fonte))
          di.fonte = `${da.raccolta.nome} (${da.raccolta.licenza})`;
        await p.note.cambiaFm(file, (fm) => void Object.assign(fm, di));
        const n: Nota = nota ?? { file, nome: file.basename, tipo: "personaggio", fm: { genere: "giocante" } };
        if (m?.regole.creazione) {
          const nuovi = componi(m.regole, scelte),
            suoi = { sottoclasse: conSottoclasse ? sottoclasse : "", aumenti: sceltiSalendo, armatura, scudo };
          await p.agganci.tutti(n, conQuello(gia, conClasse ? completa(m.regole, voci, nuovi, suoi) : nuovi));
        }
        if (!nota && !ancora) await p.note.apri(file);
      });
      if (ancora) {
        new Notice(`«${pulito}» creato.`);
        altro();
      } else chiudi();
    } finally {
      setSalva(false);
    }
  };
  return {
    p,
    nota,
    c,
    m,
    conClasse,
    genere,
    possibili,
    passo,
    setPasso,
    nome,
    setNome,
    giocatore,
    setGiocatore,
    classe,
    cambiaClasse,
    laSpecie,
    setSpecie,
    ilBackground,
    setBackground,
    livello,
    setLivello,
    classi,
    specie,
    background,
    voci,
    metodo,
    scegliMetodo,
    base,
    setBase,
    setAMano,
    tirati,
    tiraTutti,
    resta,
    troppo,
    finiti,
    modo,
    setModo,
    modoOra,
    fra,
    aChi,
    setDove,
    vClasse,
    vBackground,
    daSalire,
    saliti,
    setSaliti,
    conSottoclasse,
    sottoclasse,
    setSottoclasse,
    armature,
    armatura,
    setArmatura,
    scudo,
    setScudo,
    sceglie,
    sa,
    abilita,
    setAbilita,
    tratti,
    setTratti,
    sconosciuti,
    mancanti,
    salva,
    fai,
  };
}
