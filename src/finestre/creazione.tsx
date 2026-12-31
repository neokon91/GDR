/** @file Procedura guidata di creazione di un personaggio. */
import { Modal, Notice } from "obsidian";
import { render } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { intuito, type Voce } from "../cuore/catalogo";
import {
  componi,
  compra,
  daScegliere,
  delBackground,
  distribuisci,
  finali,
  metodi,
  restano,
  scambia,
  tiraPunteggi,
  type Metodo,
  type Scelte,
  type Tirato,
} from "../cuore/creazione";
import { conSegno, modificatore } from "../cuore/giocante";
import {
  aumentiFra,
  completa,
  eArmatura,
  eSottoclasse,
  sommati,
  sottoclassi,
  type Aumento,
} from "../cuore/progressione";
import { nomeFile } from "../cuore/modello";
import { lista, numero, oggetto, testo, type Dati } from "../cuore/valori";
import { SUOI } from "../cuore/propri";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { intero, pulito, SceltaAumento } from "../viste/aumento";
import { Icona } from "../viste/comuni";
import { Linguette } from "../viste/linguette";

/** Il personaggio di un giocatore, un passo alla volta. Ogni passo si può saltare. Con `nota` si riempie una che c'è già. */
export class FinestraCreazione extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota | null = null,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(this.nota ? `Creazione guidata di ${this.nota.nome}` : "Nuovo personaggio");
    render(
      <Creazione
        p={this.p}
        nota={this.nota}
        chiudi={() => this.close()}
        altro={() => (this.close(), new FinestraCreazione(this.p).open())}
      />,
      this.contentEl,
    );
  }
  onClose() {
    render(null, this.contentEl);
  }
}
const NOMI: Record<Metodo, [string, string]> = {
  serie: ["Serie standard", "Punteggi predefiniti da assegnare alle caratteristiche."],
  punti: ["Acquisto a punti", "Ogni punteggio ha un costo, entro un totale di punti."],
  tiro: ["Tiro dei dadi", "Punteggi tirati con i dadi, da assegnare alle caratteristiche."],
};
type Passo = "chi" | "punteggi" | "carattere";
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Creazione(props: { p: Nucleo; nota: Nota | null; chiudi: () => void; altro: () => void }) {
  const { p, nota, chiudi, altro } = props;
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
          // Chi si aggiunge a un gruppo già avviato comincia dal livello degli altri.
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
  const campoNome = useRef<HTMLInputElement>(null);
  // Obsidian mette il cursore sulla prima linguetta: qui si comincia dal nome.
  useEffect(() => {
    if (nota) return;
    const t = window.setTimeout(() => {
      // Chi sta già scrivendo altrove non si sposta.
      const scrive = activeDocument.activeElement?.matches("input, textarea, select");
      if (!scrive) campoNome.current?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, []);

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
    // Finché nessuno li ha spostati, i punteggi seguono la classe.
    if (c && metodo && metodo !== "punti" && !aMano) setBase(distribuisci(c, Object.values(base), v, trova(classi, v)));
  };
  const resta = c && metodo === "punti" ? restano(c, base) : null,
    troppo = resta !== null && resta < 0;
  const b = c ? delBackground(c, vBackground) : null,
    fra = b?.caratteristiche.length ? b.caratteristiche : (c?.caratteristiche ?? []),
    modoOra = c?.aumenti[modo] ?? [],
    aumenti: Record<string, number> = {};
  const delFondo: Record<string, number> = {};
  // Con un background si propone di alzare le più alte: con i punteggi distribuiti sono quelle che servono alla classe. Si può cambiare.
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
  // Si può creare lo stesso: ma chi salta qualcosa deve saperlo adesso, non alla prima prova di abilità.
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
  /** `ancora`: si resta qui per il prossimo del gruppo, senza aprire la scheda di questo. */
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
        // I tratti presi dal catalogo si portano dietro di chi sono: lo legge anche la scheda stampata.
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

  const elenco = (id: string, etichetta: string, v: string, set: (v: string) => void, vv: Voce[], aiuto: string) => (
    <label>
      <span>{etichetta}</span>
      <input
        type="text"
        list={`gdr-${id}`}
        value={v}
        placeholder={aiuto}
        onInput={(e) => set(e.currentTarget.value)}
        onChange={(e) => {
          const intero = intuito(
            vv.map((x) => x.nome),
            e.currentTarget.value,
          );
          if (intero !== v) set(intero);
        }}
      />
      <datalist id={`gdr-${id}`}>
        {vv.map((x) => (
          <option key={x.id} value={x.nome} />
        ))}
      </datalist>
    </label>
  );
  const passi: { chiave: Passo; nome: string }[] = [
    { chiave: "chi", nome: "Chi è" },
    ...(c ? [{ chiave: "punteggi" as const, nome: "Caratteristiche" }] : []),
    { chiave: "carattere", nome: "Carattere" },
  ];
  const i = passi.findIndex((x) => x.chiave === passo),
    dopo = passi[i + 1];
  return (
    <div class="gdr gdr-creazione">
      <Linguette voci={passi} aperta={passo} apri={(k) => setPasso(k as Passo)} />
      {passo === "chi" && (
        <div class="gdr-modulo">
          <label>
            <span>Nome</span>
            <span class="gdr-riga">
              <input
                ref={campoNome}
                type="text"
                value={nome}
                disabled={!!nota}
                onInput={(e) => setNome(e.currentTarget.value)}
              />
              {!nota && (
                <button
                  class="gdr-x clickable-icon"
                  aria-label="Genera un nome"
                  onClick={() => setNome(p.qui.dal("nome"))}
                >
                  <Icona nome="dices" />
                </button>
              )}
            </span>
          </label>
          {genere === "giocante" && (
            <label>
              <span>Giocatore</span>
              <input
                type="text"
                value={giocatore}
                placeholder="Chi lo gioca"
                onInput={(e) => setGiocatore(e.currentTarget.value)}
              />
            </label>
          )}
          {conClasse && (
            <>
              {elenco("classe", "Classe", classe, cambiaClasse, classi, "Es. Guerriero")}
              {elenco("specie", "Specie", laSpecie, setSpecie, specie, "Es. Nano")}
              {elenco("background", "Background", ilBackground, setBackground, background, "Es. Soldato")}
              <label>
                <span>Livello</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={livello}
                  onInput={(e) => setLivello(e.currentTarget.value)}
                />
              </label>
              {conSottoclasse && (
                <label>
                  <span>Sottoclasse</span>
                  <select class="dropdown" value={sottoclasse} onChange={(e) => setSottoclasse(e.currentTarget.value)}>
                    <option value="">scegli…</option>
                    {sottoclassi(voci, classe).map((x) => (
                      <option key={x.id} value={x.nome}>
                        {x.nome}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {sconosciuti.length > 0 && (
                <p class="gdr-piano" aria-live="polite">
                  {sconosciuti.map((x) => `«${x}»`).join(", ")}: non {sconosciuti.length === 1 ? "è" : "sono"} nel
                  catalogo, e la scheda ne tiene solo il nome.
                </p>
              )}
              <small class="gdr-piano">
                Le voci del catalogo compilano la scheda automaticamente. Classi, specie e background mancanti si
                aggiungono da «Catalogo», «Aggiungi un contenuto».
              </small>
            </>
          )}
        </div>
      )}
      {passo === "punteggi" && c && (
        <>
          <div class="gdr-metodi" role="radiogroup" aria-label="Metodo per i punteggi">
            {possibili.map((k) => (
              <button key={k} role="radio" aria-checked={metodo === k} onClick={() => scegliMetodo(k)}>
                <b>{NOMI[k][0]}</b>
                <small>
                  {NOMI[k][1]} {k === "tiro" && `(${c.tiro.replace("kh", " tenendo i migliori ")})`}
                </small>
              </button>
            ))}
          </div>
          {metodo === "tiro" && (
            <div class="gdr-riga">
              {tirati.map((t, k) => (
                <span key={k} class="gdr-tirato">
                  <b>{t.valore}</b>{" "}
                  <small>
                    {t.dadi.map((d, j) => (
                      <span key={j} class={d.tenuto ? "" : "gdr-scartato"}>
                        {d.valore}
                      </span>
                    ))}
                  </small>
                </span>
              ))}
              <button class="gdr-piccolo" onClick={tiraTutti}>
                <Icona nome="dices" /> Tira di nuovo
              </button>
            </div>
          )}
          {metodo === "punti" && (
            <p class={troppo ? "gdr-errore" : ""} aria-live="polite">
              Punti rimasti: <b>{resta}</b> su {c.punti!.totale}{" "}
              {/* La serie pronta costa proprio quei punti: è un buon inizio. */}
              {c.serie.length > 0 && (
                <button class="gdr-piccolo" onClick={() => setBase(distribuisci(c, c.serie, classe, vClasse))}>
                  Proponi una distribuzione
                </button>
              )}
            </p>
          )}
          {metodo && (
            <div class="gdr-punteggi">
              {c.caratteristiche.map((k) => {
                const campo = m!.campi.personaggio?.find((x) => x.chiave === k),
                  fine = finiti[k]!,
                  mod = m!.regole.giocante.modificatori.includes(k) ? modificatore(fine) : undefined,
                  valori =
                    metodo === "punti"
                      ? Object.keys(c.punti!.costi)
                          .map(Number)
                          .sort((x, y) => x - y)
                      : [...new Set(Object.values(base))].sort((x, y) => y - x);
                return (
                  <label key={k}>
                    <span>{campo?.etichetta ?? maiuscola(k)}</span>
                    <select
                      class="dropdown"
                      value={base[k]}
                      onChange={(e) => {
                        const v = Number(e.currentTarget.value);
                        setAMano(true);
                        setBase(metodo === "punti" ? { ...base, [k]: v } : scambia(base, k, v));
                      }}
                    >
                      {valori.map((v) => (
                        <option key={v} value={v}>
                          {v}
                          {metodo === "punti" && ` (${c.punti!.costi[String(v)]})`}
                        </option>
                      ))}
                    </select>
                    <small>
                      {fine !== base[k] && `diventa ${fine}`} {mod !== undefined && <b>{conSegno(mod)}</b>}
                    </small>
                  </label>
                );
              })}
            </div>
          )}
          {metodo && c.aumenti.length > 0 && (
            <div class="gdr-riga">
              <span>Aumenti{vBackground ? ` di ${vBackground.nome}` : " del background"}</span>
              <select
                class="dropdown"
                aria-label="Distribuzione degli aumenti"
                value={modo}
                onChange={(e) => {
                  setModo(Number(e.currentTarget.value));
                  setDove([]);
                }}
              >
                {c.aumenti.map((x, k) => (
                  <option key={k} value={k}>
                    {x.map((n) => `+${n}`).join(", ")}
                  </option>
                ))}
              </select>
              {modoOra.map((quanto, k) => (
                <label key={k}>
                  +{quanto} a{" "}
                  <select
                    class="dropdown"
                    aria-label={`Caratteristica con +${quanto}`}
                    value={aChi(k)}
                    onChange={(e) => {
                      const nuovo = modoOra.map((_, j) => aChi(j)),
                        v = e.currentTarget.value,
                        altro = nuovo.indexOf(v);
                      // Due aumenti non vanno sulla stessa.
                      if (altro >= 0 && altro !== k) nuovo[altro] = nuovo[k] ?? "";
                      nuovo[k] = v;
                      setDove(nuovo);
                    }}
                  >
                    <option value="">scegli…</option>
                    {fra.map((x) => (
                      <option key={x} value={x}>
                        {maiuscola(x)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {daSalire.map((l) => (
            <SceltaAumento
              key={l}
              p={p}
              c={c}
              livello={l}
              dono={l === m?.regole.livelli?.dono}
              valore={saliti[l] ?? { dove: [], talento: "" }}
              cambia={(x) => setSaliti({ ...saliti, [l]: x })}
            />
          ))}
          {metodo && conClasse && armature.length > 0 && (
            <div class="gdr-riga">
              <label>
                Armatura{" "}
                <select class="dropdown" value={armatura} onChange={(e) => setArmatura(e.currentTarget.value)}>
                  <option value="">nessuna</option>
                  {armature.map((x) => (
                    <option key={x.id} value={x.nome}>
                      {x.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input type="checkbox" checked={scudo} onChange={(e) => setScudo(e.currentTarget.checked)} /> Scudo
              </label>
            </div>
          )}
          {metodo && sceglie && sceglie.quante > 0 && (
            <fieldset class="gdr-abilita">
              <legend>
                Abilità: scegline {sceglie.quante} <small>({abilita.length} scelte)</small>
              </legend>
              {sceglie.fra.map((x) => {
                const suo = sa.includes(x),
                  scelta = abilita.includes(x);
                return (
                  <label key={x} title={suo ? `Già dal background ${vBackground?.nome}` : ""}>
                    <input
                      type="checkbox"
                      checked={suo || scelta}
                      disabled={suo || (!scelta && abilita.length >= sceglie.quante)}
                      onChange={() => setAbilita(scelta ? abilita.filter((y) => y !== x) : [...abilita, x])}
                    />{" "}
                    {maiuscola(x)}
                  </label>
                );
              })}
            </fieldset>
          )}
          {!metodo && <p class="gdr-piano">Se i punteggi sono già stati definiti, saltare questo passaggio.</p>}
        </>
      )}
      {passo === "carattere" && <Tratti p={p} genere={genere} tratti={tratti} cambia={setTratti} />}
      {(passo !== "chi" || (conSottoclasse && !sottoclasse)) && mancanti.length > 0 && (
        <p class="gdr-piano" aria-live="polite">
          Da scegliere: {mancanti.join(" e ")}. Modificabile in seguito nella scheda.
        </p>
      )}
      {!nomeFile(nome) && passo !== "chi" && (
        <p class="gdr-piano" aria-live="polite">
          Manca il nome del personaggio:{" "}
          <button class="gdr-piccolo" onClick={() => setPasso("chi")}>
            Indica il nome
          </button>
        </p>
      )}
      <div class="modal-button-container">
        {dopo && (
          <button class={nota ? "" : "mod-cta"} onClick={() => setPasso(dopo.chiave)}>
            Avanti: {dopo.nome}
          </button>
        )}
        {!nota && (
          <button disabled={salva || !nomeFile(nome) || troppo} onClick={() => void fai(true)}>
            Crea e aggiungi un altro
          </button>
        )}
        <button
          class={nota || !dopo ? "mod-cta" : ""}
          disabled={salva || !nomeFile(nome) || troppo}
          onClick={() => void fai()}
        >
          {nota ? "Salva nella scheda" : "Crea il personaggio"}
        </button>
      </div>
    </div>
  );
}

/** Tratti e abilità nuovi si aggiungono a quelli che c'erano. */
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

type PropsTratti = {
  p: Nucleo;
  genere: string;
  tratti: Record<string, string>;
  cambia: (t: Record<string, string>) => void;
};
/** Una riga per tratto: si scrive, o si tira. «Riempi i vuoti» non tocca quello che c'è. */
function Tratti({ p, genere, tratti, cambia }: PropsTratti) {
  const campi = p.carattere.campi(genere),
    vuoti = campi.filter((k) => !tratti[k.chiave]?.trim());
  const tira = async (quali: string[]) => {
    const nuovi = { ...tratti };
    for (const k of quali) nuovi[k] = await p.carattere.tira(k, tratti[k]);
    cambia(nuovi);
  };
  return (
    <>
      <div class="gdr-riga">
        <button onClick={() => void tira((vuoti.length ? vuoti : campi).map((k) => k.chiave))}>
          <Icona nome="dices" />{" "}
          {!vuoti.length ? "Tira di nuovo tutto" : vuoti.length === campi.length ? "Tira tutto" : "Riempi i vuoti"}
        </button>
        <small class="gdr-piano">
          Conservare i tratti utili ed eliminare gli altri. Le righe vuote non vengono salvate.
        </small>
      </div>
      <div class="gdr-modulo gdr-tratti-a-caso">
        {campi.map((k) => {
          const sua = p.carattere.tabella(k.chiave);
          return (
            <label key={k.chiave}>
              <span>
                {k.etichetta}
                {sua && <small class="gdr-piano"> dalla tua tabella</small>}
              </span>
              <span class="gdr-riga">
                <textarea
                  rows={1}
                  value={tratti[k.chiave]}
                  placeholder={k.aiuto}
                  onInput={(e) => cambia({ ...tratti, [k.chiave]: e.currentTarget.value })}
                />
                <button
                  class="gdr-x clickable-icon"
                  aria-label={`${k.etichetta}: genera`}
                  onClick={() => void tira([k.chiave])}
                >
                  <Icona nome="dices" />
                </button>
              </span>
            </label>
          );
        })}
      </div>
    </>
  );
}

/** Solo il carattere, per chiunque: anche un PNG incontrato per strada. */
export class FinestraCarattere extends Modal {
  constructor(
    private p: Nucleo,
    private nota: Nota,
  ) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta");
    this.setTitle(`Carattere di ${this.nota.nome}`);
    render(<SoloCarattere p={this.p} nota={this.nota} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function SoloCarattere({ p, nota, chiudi }: { p: Nucleo; nota: Nota; chiudi: () => void }) {
  const genere = testo(nota.fm.genere),
    campi = p.carattere.campi(genere),
    [tratti, setTratti] = useState<Record<string, string>>(() =>
      Object.fromEntries(campi.map((k) => [k.chiave, testo(nota.fm[k.chiave])])),
    );
  const salva = () =>
    void p.note
      .cambiaFm(nota.file, (fm) => {
        for (const [k, v] of Object.entries(tratti))
          if (v.trim()) fm[k] = v.trim();
          else if (testo(fm[k])) delete fm[k];
      })
      .then(chiudi);
  return (
    <div class="gdr gdr-creazione">
      <Tratti p={p} genere={genere} tratti={tratti} cambia={setTratti} />
      <div class="modal-button-container">
        <button class="mod-cta" onClick={salva}>
          Salva nella scheda
        </button>
      </div>
    </div>
  );
}

/** I numeri di tutto il gruppo in una griglia: per chi ha le schede dei giocatori davanti e le deve copiare. */
export class FinestraNumeri extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.modalEl.addClass("gdr-consulta", "gdr-larga");
    this.setTitle("Numeri del gruppo");
    render(<Numeri p={this.p} chiudi={() => this.close()} />, this.contentEl);
  }
  onClose() {
    render(null, this.contentEl);
  }
}
function Numeri({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const m = p.config.modulo!,
    gruppo = p.indice.gruppo(),
    { giocante } = m.regole,
    campi = giocante.righe
      .flat()
      .filter((k) => k !== "pf" && k !== "background" && k !== "pe")
      .flatMap((k) => m.campi.personaggio?.find((c) => c.chiave === k) ?? []),
    // Le abilità che lo schermo del master tiene d'occhio: qui si scrive il loro bonus.
    abilita = [
      ...new Set(
        Object.values(m.schermo.gruppo).flatMap((t) => [...t.matchAll(/abilita\.([\p{L}_]+)/gu)].map((x) => x[1]!)),
      ),
    ];
  const [scritti, setScritti] = useState<Record<string, Record<string, string>>>({});
  const chiave = (k: string) => `abilita.${k}`;
  const ora = (n: Nota, k: string): string => {
    const suo = scritti[n.file.path]?.[k];
    if (suo !== undefined) return suo;
    const g = p.qui.numeri(n);
    return k.startsWith("abilita.")
      ? testo((g.abilita as Dati | undefined)?.[k.slice("abilita.".length)])
      : testo(g[k]);
  };
  const metti = (n: Nota, k: string, v: string) =>
    setScritti((x) => ({ ...x, [n.file.path]: { ...x[n.file.path], [k]: v } }));
  const salva = async () => {
    await p.annulla.insieme(async () => {
      for (const n of gruppo) {
        const nuovi = scritti[n.file.path];
        if (!nuovi) continue;
        const v: Dati = {},
          sue = { ...(p.qui.numeri(n).abilita as Dati | undefined) };
        for (const [k, t] of Object.entries(nuovi)) {
          const x = t.trim().replace(/^\+/, "").replace("−", "-");
          if (k.startsWith("abilita.")) {
            const a = k.slice("abilita.".length);
            if (numero(x) === undefined) delete sue[a];
            else sue[a] = numero(x);
            v.abilita = Object.keys(sue).length ? sue : null;
          } else {
            const c = campi.find((y) => y.chiave === k);
            v[k] = c?.tipo === "numero" ? (numero(x) ?? null) : x || null;
          }
        }
        // Chi arriva adesso è in forze.
        if (v.pf_max && numero(p.qui.numeri(n).pf) === undefined) v.pf = v.pf_max;
        await p.agganci.tutti(n, v);
      }
    });
    chiudi();
  };
  if (!gruppo.length) return <p class="gdr-piano">Aggiungere prima i personaggi al gruppo, dalla Home.</p>;
  return (
    <div class="gdr gdr-numeri">
      <p class="gdr-piano">
        Una riga per personaggio. Tab passa alla casella successiva. I valori lasciati vuoti restano invariati.
      </p>
      <div class="gdr-scorre">
        <table class="gdr-in-breve">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              {campi.map((c) => (
                <th key={c.chiave} scope="col">
                  {giocante.sigle[c.chiave] ?? c.etichetta}
                </th>
              ))}
              {abilita.map((a) => (
                <th key={a} scope="col" title={`Il bonus di ${a}, se ha competenza`}>
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {gruppo.map((n) => (
              <tr key={n.file.path}>
                <th scope="row">{n.nome}</th>
                {[...campi.map((c) => c.chiave), ...abilita.map(chiave)].map((k) => {
                  const c = campi.find((x) => x.chiave === k),
                    num = !c || c.tipo === "numero";
                  return (
                    <td key={k}>
                      <input
                        type="text"
                        inputMode={num ? "numeric" : "text"}
                        class={num ? "gdr-corto" : ""}
                        aria-label={`${c ? c.etichetta : k.slice("abilita.".length)} di ${n.nome}`}
                        value={ora(n, k)}
                        onInput={(e) => metti(n, k, e.currentTarget.value)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="modal-button-container">
        <button class="mod-cta" onClick={() => void salva()}>
          Salva
        </button>
      </div>
    </div>
  );
}
